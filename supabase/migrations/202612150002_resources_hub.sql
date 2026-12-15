-- Lingo Resources Hub user state (bookmarks, recently viewed, completed)
create table if not exists public.resource_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resource_id text not null,
  is_saved boolean not null default false,
  is_completed boolean not null default false,
  last_viewed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, resource_id)
);

create index if not exists resource_progress_user_idx
  on public.resource_progress (user_id, updated_at desc);

alter table public.resource_progress enable row level security;

drop policy if exists "Users can manage own resource progress" on public.resource_progress;
create policy "Users can manage own resource progress"
  on public.resource_progress for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
