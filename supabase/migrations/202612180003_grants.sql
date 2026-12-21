-- New Supabase projects no longer grant table access automatically.
-- Grants let the Data API reach a table. Row Level Security still decides
-- which rows each signed-in user can see or change.

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;

grant select, insert, update, delete on table public.account_secrets to service_role;

grant select on table public.choir_categories to anon, authenticated;
grant select, insert, update, delete on table public.choir_categories to service_role;

grant select on table public.songs to anon, authenticated;
grant insert, update on table public.songs to authenticated;
grant select, insert, update, delete on table public.songs to service_role;

grant select on table public.vocal_parts to anon, authenticated;
grant insert, update, delete on table public.vocal_parts to authenticated;
grant select, insert, update, delete on table public.vocal_parts to service_role;

grant select, insert, update, delete on table public.user_scores to authenticated;
grant select, insert, update, delete on table public.user_scores to service_role;

grant select, insert, update, delete on table public.extracted_parts to authenticated;
grant select, insert, update, delete on table public.extracted_parts to service_role;

grant select, insert, delete on table public.practice_sessions to authenticated;
grant select, insert, update, delete on table public.practice_sessions to service_role;

-- Publishing writes the shared song and its parts with the signed-in user.
create policy "Users can insert their published songs"
  on public.songs for insert
  with check (auth.uid() = owner_id);

create policy "Users can update their published songs"
  on public.songs for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Users can insert parts of their songs"
  on public.vocal_parts for insert
  with check (
    exists (
      select 1 from public.songs
      where songs.id = vocal_parts.song_id and songs.owner_id = auth.uid()
    )
  );
