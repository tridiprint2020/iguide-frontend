-- Representantes de I·GUIDE: fichas y fotos privadas, con aprobación.
-- Nadie entra directo: RLS sin políticas y sin permisos. Solo la función «rep», que revisa la llave.
begin;
create table public.iguide_rep_people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 60),
  role text not null check (role in ('rep', 'admin')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.iguide_rep_keys (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  person_id uuid not null references public.iguide_rep_people(id),
  kind text not null check (kind in ('invite', 'device')),
  expires_at timestamptz,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.iguide_rep_keys (person_id);
create table public.iguide_rep_visits (
  person_id uuid not null references public.iguide_rep_people(id),
  local_id text not null check (local_id ~ '^([A-Z]{3}-[0-9]{4}|NUEVO-[a-z0-9]{6,12})$'),
  title text not null check (length(title) <= 300),
  data jsonb not null,
  state text not null default 'review' check (state in ('review', 'fix', 'approved', 'rejected')),
  reason text not null default '' check (length(reason) <= 400),
  decided_by uuid references public.iguide_rep_people(id),
  decided_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (person_id, local_id)
);
create table public.iguide_rep_photos (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null,
  local_id text not null,
  ref text not null check (length(ref) <= 120),
  path text not null unique,
  state text not null default 'review' check (state in ('review', 'approved', 'rejected')),
  reason text not null default '' check (length(reason) <= 400),
  removed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (person_id, local_id, ref),
  foreign key (person_id, local_id) references public.iguide_rep_visits(person_id, local_id)
);
create table public.iguide_rep_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid not null references public.iguide_rep_people(id),
  person_id uuid, local_id text, photo_id uuid,
  action text not null, reason text not null default '', previous jsonb
);
alter table public.iguide_rep_people enable row level security;
alter table public.iguide_rep_keys enable row level security;
alter table public.iguide_rep_visits enable row level security;
alter table public.iguide_rep_photos enable row level security;
alter table public.iguide_rep_log enable row level security;
revoke all on public.iguide_rep_people, public.iguide_rep_keys, public.iguide_rep_visits, public.iguide_rep_photos, public.iguide_rep_log from public, anon, authenticated;
grant select, insert, update on public.iguide_rep_people, public.iguide_rep_keys, public.iguide_rep_visits, public.iguide_rep_photos, public.iguide_rep_log to service_role;
grant delete on public.iguide_rep_keys to service_role;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('iguide-rep-photos', 'iguide-rep-photos', false, 5242880, array['image/jpeg']);
commit;
