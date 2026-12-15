-- Lingo Supabase Schema, Row Level Security, and Private Storage
-- Apply via Supabase CLI (`supabase db push`) or the Supabase Dashboard SQL Editor.

create extension if not exists pgcrypto;

-- 1. User profiles & language preferences
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  original_language text not null default 'en' check (original_language in ('en', 'ru', 'fr', 'de', 'es')),
  target_language text not null default 'ru' check (target_language in ('en', 'ru', 'fr', 'de', 'es')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Learning activities (Reading, Writing, Speaking)
create table if not exists public.learning_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  kind text not null check (kind in ('reading', 'writing', 'speaking')),
  words integer not null default 0 check (words >= 0),
  target_language text check (target_language in ('en', 'ru', 'fr', 'de', 'es')),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);

create index if not exists learning_activities_user_occurred_idx
  on public.learning_activities (user_id, occurred_at desc);

alter table public.learning_activities enable row level security;

drop policy if exists "Users can manage own activities" on public.learning_activities;
create policy "Users can manage own activities"
  on public.learning_activities for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3. Vocabulary library & spaced repetition state
create table if not exists public.vocabulary_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text,
  word text not null check (char_length(btrim(word)) > 0),
  word_normalized text generated always as (lower(btrim(word))) stored,
  translation text not null default '',
  definition text not null default '',
  example text not null default '',
  target_language text not null check (target_language in ('en', 'ru', 'fr', 'de', 'es')),
  original_language text not null check (original_language in ('en', 'ru', 'fr', 'de', 'es')),
  due_at timestamptz not null default now(),
  interval_days integer not null default 0 check (interval_days >= 0),
  review_count integer not null default 0 check (review_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, target_language, word_normalized)
);

create index if not exists vocabulary_words_user_due_idx
  on public.vocabulary_words (user_id, target_language, due_at asc);

alter table public.vocabulary_words enable row level security;

drop policy if exists "Users can manage own vocabulary" on public.vocabulary_words;
create policy "Users can manage own vocabulary"
  on public.vocabulary_words for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4. Saved reading materials (metadata + optional Storage path)
create table if not exists public.reading_materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) > 0),
  kind text not null check (kind in ('pdf', 'docx', 'text', 'webpage')),
  target_language text not null check (target_language in ('en', 'ru', 'fr', 'de', 'es')),
  storage_path text,
  source_url text,
  excerpt text not null default '',
  page_count integer not null default 1 check (page_count >= 1),
  pages_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists reading_materials_user_created_idx
  on public.reading_materials (user_id, created_at desc);

alter table public.reading_materials enable row level security;

drop policy if exists "Users can manage own reading materials" on public.reading_materials;
create policy "Users can manage own reading materials"
  on public.reading_materials for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 5. Pronunciation assessment summaries (raw audio is never persisted)
create table if not exists public.pronunciation_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  language_code text not null check (language_code in ('en', 'ru', 'fr', 'de', 'es')),
  passage_excerpt text not null,
  overall_score double precision,
  accuracy_score double precision,
  fluency_score double precision,
  completeness_score double precision,
  assessable boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists pronunciation_attempts_user_created_idx
  on public.pronunciation_attempts (user_id, created_at desc);

alter table public.pronunciation_attempts enable row level security;

drop policy if exists "Users can manage own pronunciation attempts" on public.pronunciation_attempts;
create policy "Users can manage own pronunciation attempts"
  on public.pronunciation_attempts for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 6. Private Storage bucket for uploaded reading documents
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'reading-materials',
  'reading-materials',
  false,
  15728640,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown'
  ]
)
on conflict (id) do nothing;

drop policy if exists "Users can upload own reading files" on storage.objects;
create policy "Users can upload own reading files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'reading-materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can view own reading files" on storage.objects;
create policy "Users can view own reading files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'reading-materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update own reading files" on storage.objects;
create policy "Users can update own reading files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'reading-materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'reading-materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete own reading files" on storage.objects;
create policy "Users can delete own reading files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'reading-materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
