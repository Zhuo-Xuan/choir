-- Choir Studio schema.
-- slug is added to choir_categories so category addresses stay stable.
-- owner_id and published_from_score_id keep publication ownership.
-- account_secrets stores recovery hashes. Clients cannot read this table.
-- song_title and part_name on practice_sessions make recent practice readable.

create extension if not exists "pgcrypto";

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  created_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[A-Za-z0-9_]{3,20}$')
);

create unique index profiles_username_lower_idx on public.profiles (lower(username));

create table public.account_secrets (
  user_id uuid primary key references public.profiles (id) on delete cascade on update cascade,
  recovery_hash text not null,
  created_at timestamptz not null default now()
);

create table public.choir_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  composer text not null,
  arranger text,
  description text,
  category_id uuid not null references public.choir_categories (id),
  cover_image_url text,
  is_published boolean not null default false,
  owner_id uuid references public.profiles (id) on delete set null on update cascade,
  published_from_score_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vocal_parts (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references public.songs (id) on delete cascade,
  part_name text not null,
  musicxml_path text,
  midi_path text,
  sheet_music_path text,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.user_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade on update cascade,
  title text not null,
  composer text not null,
  arranger text,
  category_id uuid references public.choir_categories (id),
  original_pdf_path text not null,
  musicxml_path text,
  processing_status text not null default 'uploaded',
  processing_error text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_scores_status_check check (
    processing_status in ('uploaded', 'processing', 'review', 'ready', 'failed')
  )
);

alter table public.songs
  add constraint songs_published_from_score_fk
  foreign key (published_from_score_id) references public.user_scores (id) on delete set null;

create table public.extracted_parts (
  id uuid primary key default gen_random_uuid(),
  score_id uuid not null references public.user_scores (id) on delete cascade,
  part_name text not null,
  musicxml_path text,
  midi_path text,
  pdf_path text,
  created_at timestamptz not null default now()
);

create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade on update cascade,
  song_id text,
  user_score_id uuid references public.user_scores (id) on delete set null,
  vocal_part_id text,
  song_title text,
  part_name text,
  practice_duration integer not null default 0,
  playback_speed numeric not null default 1,
  evaluation_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  constraint practice_sessions_source_check check (
    song_id is not null or user_score_id is not null
  )
);

create index songs_category_idx on public.songs (category_id);
create index songs_published_idx on public.songs (is_published);
create index vocal_parts_song_idx on public.vocal_parts (song_id);
create index user_scores_user_idx on public.user_scores (user_id);
create index extracted_parts_score_idx on public.extracted_parts (score_id);
create index practice_sessions_user_idx on public.practice_sessions (user_id, created_at desc);

insert into public.choir_categories (slug, name, description, display_order) values
  ('category-1', 'Choir Category 1', 'A temporary category for the first choir group.', 1),
  ('category-2', 'Choir Category 2', 'A temporary category for the second choir group.', 2),
  ('category-3', 'Choir Category 3', 'A temporary category for the third choir group.', 3),
  ('category-4', 'Choir Category 4', 'A temporary category for the fourth choir group.', 4);
