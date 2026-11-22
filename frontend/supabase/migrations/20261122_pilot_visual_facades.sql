-- Community photos are visible only to the existing photo editors.
-- Only reviewed feature descriptors can be read by the AR view.
create table public.iguide_facade_submissions (
  id uuid primary key,
  mission_id text not null check (mission_id = 'HOT-0103'),
  consent_version text not null check (consent_version = 'facade-v1'),
  signature text not null check (length(signature) between 648 and 2016 and length(signature) % 36 = 0 and signature ~ '^[0-9a-f]+$'),
  preview text not null check (length(preview) between 100 and 45000 and preview ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$'),
  created_at timestamptz not null default now()
);
create table public.iguide_facade_references (
  id uuid primary key,
  mission_id text not null check (mission_id = 'HOT-0103'),
  signature text not null check (length(signature) between 648 and 2016 and length(signature) % 36 = 0 and signature ~ '^[0-9a-f]+$'),
  approved_at timestamptz not null default now(),
  unique (mission_id, signature)
);
alter table public.iguide_facade_submissions enable row level security;
alter table public.iguide_facade_references enable row level security;
revoke all on public.iguide_facade_submissions, public.iguide_facade_references from public, anon, authenticated;
grant insert (id,mission_id,consent_version,signature,preview) on public.iguide_facade_submissions to anon, authenticated;
grant select, delete on public.iguide_facade_submissions to authenticated;
grant select on public.iguide_facade_references to anon, authenticated;
grant insert (id,mission_id,signature) on public.iguide_facade_references to authenticated;
create policy "Contribute a single reviewed crop" on public.iguide_facade_submissions for insert to anon, authenticated with check (consent_version = 'facade-v1');
create policy "Editors see proposed facades" on public.iguide_facade_submissions for select to authenticated using ((select iguide_private.iguide_is_photo_editor()));
create policy "Editors resolve proposals" on public.iguide_facade_submissions for delete to authenticated using ((select iguide_private.iguide_is_photo_editor()));
create policy "Read reviewed patterns" on public.iguide_facade_references for select to anon, authenticated using (true);
create policy "Editors publish facade patterns" on public.iguide_facade_references for insert to authenticated with check ((select iguide_private.iguide_is_photo_editor()));

-- A small, bounded review queue. Visitors cannot see anyone else's contribution.
create function iguide_private.iguide_limit_facade_queue() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(1930770266);
  if exists(select 1 from public.iguide_facade_submissions where id = new.id) or
     exists(select 1 from public.iguide_facade_references where id = new.id) then
    raise unique_violation using message = 'facade already received';
  end if;
  if (select count(*) from public.iguide_facade_submissions) >= 100 then
    raise exception 'facade queue full' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function iguide_private.iguide_limit_facade_queue() from public, anon, authenticated;
create trigger iguide_limit_facade_queue before insert on public.iguide_facade_submissions
for each row execute function iguide_private.iguide_limit_facade_queue();

create function public.iguide_review_facade(submission uuid, publish boolean) returns void
language plpgsql security invoker set search_path = '' as $$
declare candidate public.iguide_facade_submissions%rowtype;
begin
  if not iguide_private.iguide_is_photo_editor() then raise exception 'editor required' using errcode = '42501'; end if;
  -- Deletion and optional publication share one transaction, including on retries.
  delete from public.iguide_facade_submissions where id = submission returning * into candidate;
  if found and publish then
    insert into public.iguide_facade_references(id,mission_id,signature)
    values(candidate.id,candidate.mission_id,candidate.signature) on conflict do nothing;
  end if;
end;
$$;
revoke all on function public.iguide_review_facade(uuid,boolean) from public, anon;
grant execute on function public.iguide_review_facade(uuid,boolean) to authenticated;
