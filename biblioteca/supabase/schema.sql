-- Biblioteca pessoal — schema Supabase (PostgreSQL + RLS + Storage)
-- Aplicar no SQL Editor do Supabase. Bucket de arquivos: "biblioteca" (privado).

create extension if not exists pgcrypto;

create table public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.folders(id) on delete cascade,
  name text not null,
  color text not null default '#3b82f6',
  icon text not null default '📁',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table public.folder_locks (
  folder_id uuid primary key references public.folders(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  pin_hash text not null,        -- SHA-256(salt + PIN), nunca texto puro
  pin_salt text not null,
  created_at timestamptz not null default now()
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  kind text not null check (kind in ('image','link','note','file')),
  title text not null default '',
  description text not null default '',
  url text,                      -- link externo ou caminho no Storage
  body text,                     -- texto da nota
  mime text,
  size_bytes bigint,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  unique (owner_id, name)
);

create table public.item_tags (
  item_id uuid references public.items(id) on delete cascade,
  tag_id uuid references public.tags(id) on delete cascade,
  primary key (item_id, tag_id)
);

alter table public.folders enable row level security;
alter table public.folder_locks enable row level security;
alter table public.items enable row level security;
alter table public.tags enable row level security;
alter table public.item_tags enable row level security;

create policy "own folders" on public.folders for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "own locks" on public.folder_locks for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "own items" on public.items for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "own tags" on public.tags for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "own item_tags" on public.item_tags for all
  using (exists (select 1 from public.items i where i.id = item_id and i.owner_id = auth.uid()))
  with check (exists (select 1 from public.items i where i.id = item_id and i.owner_id = auth.uid()));

-- Storage: criar bucket privado "biblioteca" e política por pasta do usuário:
-- insert into storage.buckets (id, name, public) values ('biblioteca','biblioteca', false);
-- create policy "own files" on storage.objects for all
--   using (bucket_id = 'biblioteca' and (storage.foldername(name))[1] = auth.uid()::text)
--   with check (bucket_id = 'biblioteca' and (storage.foldername(name))[1] = auth.uid()::text);
