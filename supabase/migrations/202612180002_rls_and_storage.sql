-- Row Level Security and storage policies.
-- The service role key must stay on the server. It is never sent to the browser.

alter table public.profiles enable row level security;
alter table public.account_secrets enable row level security;
alter table public.choir_categories enable row level security;
alter table public.songs enable row level security;
alter table public.vocal_parts enable row level security;
alter table public.user_scores enable row level security;
alter table public.extracted_parts enable row level security;
alter table public.practice_sessions enable row level security;

create policy "Public can read categories"
  on public.choir_categories for select
  using (true);

create policy "Public can read published songs"
  on public.songs for select
  using (is_published = true);

create policy "Public can read parts of published songs"
  on public.vocal_parts for select
  using (
    exists (
      select 1 from public.songs
      where songs.id = vocal_parts.song_id and songs.is_published = true
    )
  );

create policy "Users can read their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can read their own scores"
  on public.user_scores for select
  using (auth.uid() = user_id);

create policy "Users can insert their own scores"
  on public.user_scores for insert
  with check (auth.uid() = user_id and is_published = false);

create policy "Users can update their own scores"
  on public.user_scores for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own scores"
  on public.user_scores for delete
  using (auth.uid() = user_id);

create policy "Users can read their extracted parts"
  on public.extracted_parts for select
  using (
    exists (
      select 1 from public.user_scores
      where user_scores.id = extracted_parts.score_id
        and user_scores.user_id = auth.uid()
    )
  );

create policy "Users can manage their extracted parts"
  on public.extracted_parts for all
  using (
    exists (
      select 1 from public.user_scores
      where user_scores.id = extracted_parts.score_id
        and user_scores.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.user_scores
      where user_scores.id = extracted_parts.score_id
        and user_scores.user_id = auth.uid()
    )
  );

create policy "Users can read their practice history"
  on public.practice_sessions for select
  using (auth.uid() = user_id);

create policy "Users can insert their practice history"
  on public.practice_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their practice history"
  on public.practice_sessions for delete
  using (auth.uid() = user_id);

-- account_secrets has RLS enabled and no policies for anon or authenticated roles.
-- Only the service role, used on the server, can read or write recovery hashes.

insert into storage.buckets (id, name, public)
values
  ('private-scores', 'private-scores', false),
  ('processed-scores', 'processed-scores', false),
  ('public-scores', 'public-scores', true)
on conflict (id) do nothing;

create policy "Users manage their private originals"
  on storage.objects for all
  using (
    bucket_id = 'private-scores'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'private-scores'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users manage their processed files"
  on storage.objects for all
  using (
    bucket_id = 'processed-scores'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'processed-scores'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Anyone can read published score files"
  on storage.objects for select
  using (bucket_id = 'public-scores');

create policy "Owners can write published score files"
  on storage.objects for insert
  with check (
    bucket_id = 'public-scores'
    and auth.role() = 'authenticated'
  );
