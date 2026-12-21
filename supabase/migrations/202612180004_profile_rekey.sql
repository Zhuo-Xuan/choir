-- Recovery used to change profiles.id. Child tables must follow that change.
-- The app now moves the account by creating a new profile row, but these
-- cascades keep older databases consistent if a profile id is ever updated.

alter table public.account_secrets
  drop constraint if exists account_secrets_user_id_fkey;
alter table public.account_secrets
  add constraint account_secrets_user_id_fkey
  foreign key (user_id) references public.profiles (id)
  on delete cascade on update cascade;

alter table public.user_scores
  drop constraint if exists user_scores_user_id_fkey;
alter table public.user_scores
  add constraint user_scores_user_id_fkey
  foreign key (user_id) references public.profiles (id)
  on delete cascade on update cascade;

alter table public.practice_sessions
  drop constraint if exists practice_sessions_user_id_fkey;
alter table public.practice_sessions
  add constraint practice_sessions_user_id_fkey
  foreign key (user_id) references public.profiles (id)
  on delete cascade on update cascade;

alter table public.songs
  drop constraint if exists songs_owner_id_fkey;
alter table public.songs
  add constraint songs_owner_id_fkey
  foreign key (owner_id) references public.profiles (id)
  on delete set null on update cascade;
