-- Pilot database only. Authenticated participants may write. Reading a place is public.
create schema iguide_review_store;
revoke all on schema iguide_review_store from public;
grant usage on schema iguide_review_store to anon, authenticated;

create table iguide_review_store.places (place_id text primary key);
insert into iguide_review_store.places (place_id) values
  ('EXP-0001'),
  ('EXP-0002'),
  ('EXP-0003'),
  ('EXP-0004'),
  ('RES-0001'),
  ('RES-0002'),
  ('RES-0003'),
  ('RES-0004'),
  ('RES-0005'),
  ('RES-0006'),
  ('RES-0007'),
  ('RES-0008'),
  ('RES-0009'),
  ('RES-0010'),
  ('RES-0011'),
  ('RES-0012'),
  ('CAF-0001'),
  ('CAF-0002'),
  ('CAF-0003'),
  ('CAF-0101'),
  ('CAF-0102'),
  ('BAR-0001'),
  ('BAR-0002'),
  ('BAR-0003'),
  ('NGT-0001'),
  ('NGT-0002'),
  ('NGT-0003'),
  ('HOT-0101'),
  ('HOT-0102'),
  ('HOT-0103'),
  ('HOT-0104'),
  ('HOT-0105'),
  ('HOT-0106'),
  ('HOT-0107'),
  ('MUS-0001'),
  ('MUS-0002'),
  ('FES-0001'),
  ('FES-0002'),
  ('FES-0003'),
  ('CRA-0001'),
  ('CRA-0002'),
  ('FRT-0001');
create table iguide_review_store.opinions (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references iguide_review_store.places(place_id),
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  visited boolean not null,
  alias text not null default '' check (length(alias) <= 40),
  body text not null default '' check (length(body) <= 800),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (place_id, author_id)
);
create index iguide_reviews_feed_order on iguide_review_store.opinions(place_id, updated_at desc, id desc) where not hidden;
create index iguide_reviews_by_author on iguide_review_store.opinions(author_id);

alter table iguide_review_store.places enable row level security;
alter table iguide_review_store.opinions enable row level security;
create policy read_catalog on iguide_review_store.places for select to anon, authenticated using (true);
create policy read_visible on iguide_review_store.opinions for select to anon, authenticated using (not hidden);
create policy read_own on iguide_review_store.opinions for select to authenticated using (author_id = (select auth.uid()));
create policy add_own on iguide_review_store.opinions for insert to authenticated with check (author_id = (select auth.uid()));
create policy change_own on iguide_review_store.opinions for update to authenticated using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy withdraw_own on iguide_review_store.opinions for delete to authenticated using (author_id = (select auth.uid()));

revoke all on all tables in schema iguide_review_store from public, anon, authenticated;
grant select(place_id) on iguide_review_store.places to authenticated;
grant select(id, place_id, stars, visited, alias, body, hidden, updated_at) on iguide_review_store.opinions to anon;
grant select, delete on iguide_review_store.opinions to authenticated;
grant insert(place_id, stars, visited, alias, body), update(stars, visited, alias, body, updated_at)
  on iguide_review_store.opinions to authenticated;

create view public.iguide_review_feed with (security_invoker = true) as
select id, place_id, stars, visited, alias, body, updated_at
from iguide_review_store.opinions where not hidden;
create view public.iguide_review_summary with (security_invoker = true) as
select place_id, visited, count(*) as votes, round(avg(stars), 1) as average
from iguide_review_store.opinions where not hidden group by place_id, visited;
create view public.iguide_review_mine with (security_invoker = true) as
select id, place_id, stars, visited, alias, body, updated_at, hidden
from iguide_review_store.opinions where author_id = (select auth.uid());
revoke all on public.iguide_review_feed, public.iguide_review_summary, public.iguide_review_mine from public, anon, authenticated;
grant select on public.iguide_review_feed, public.iguide_review_summary to anon, authenticated;
grant select on public.iguide_review_mine to authenticated;

create function public.iguide_submit_review(p_place_id text, p_stars smallint, p_visited boolean, p_alias text, p_body text, p_expected timestamptz)
returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare
  result timestamptz;
begin
  if (select auth.uid()) is null then raise insufficient_privilege; end if;
  if p_stars is null or p_stars not between 1 and 5 or p_visited is null then
    raise exception using errcode='22023', message='invalid rating or visit status';
  end if;
  if p_expected is null then
    insert into iguide_review_store.opinions(place_id, stars, visited, alias, body)
    values (p_place_id, p_stars, p_visited, btrim(coalesce(p_alias,'')), btrim(coalesce(p_body,'')))
    on conflict (place_id, author_id) do nothing returning updated_at into result;
  else
    update iguide_review_store.opinions
    set stars=p_stars, visited=p_visited, alias=btrim(coalesce(p_alias,'')), body=btrim(coalesce(p_body,'')), updated_at=clock_timestamp()
    where place_id=p_place_id and author_id=(select auth.uid()) and updated_at=p_expected
    returning updated_at into result;
  end if;
  if result is null then raise exception using errcode='40001', message='refresh before updating this review'; end if;
  return result;
end;
$$;
create function public.iguide_remove_review(p_place_id text, p_expected timestamptz)
returns boolean language sql security invoker set search_path = '' as $$
  with removed as (
    delete from iguide_review_store.opinions
    where place_id=p_place_id and author_id=(select auth.uid()) and updated_at=p_expected
    returning 1
  ) select exists(select 1 from removed);
$$;
revoke all on function public.iguide_submit_review(text,smallint,boolean,text,text,timestamptz), public.iguide_remove_review(text,timestamptz) from public, anon, authenticated;
grant execute on function public.iguide_submit_review(text,smallint,boolean,text,text,timestamptz), public.iguide_remove_review(text,timestamptz) to authenticated;
