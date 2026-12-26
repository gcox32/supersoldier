-- ============================================================================
-- PROJECT: REBIRTH // SUPERSOLDIER — Food Capture (Visual Embeddings & pgvector)
-- Run this in your Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists vector;

-- 1. Visual Reference Embeddings (Photo -> Previous Food/Meal matching)
create table if not exists public.food_media_embeddings (
  id text primary key,
  food_id text references public.foods(id) on delete cascade,
  meal_id text references public.meals(id) on delete cascade,
  display_name text not null,
  photo_url text not null,
  embedding vector(768) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_food_media_embeddings_cosine
  on public.food_media_embeddings
  using hnsw (embedding vector_cosine_ops);

-- 2. Row Level Security (Single-User Authenticated)
alter table public.food_media_embeddings enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'food_media_embeddings'
      and policyname = 'authenticated_all_food_media_embeddings'
  ) then
    create policy "authenticated_all_food_media_embeddings"
      on public.food_media_embeddings for all to authenticated
      using (auth.uid() is not null) with check (auth.uid() is not null);
  end if;
end $$;

-- 3. Cosine Similarity Search RPC for resolve-food-photo Edge Function
create or replace function public.match_food_media_embeddings(
  query_embedding vector(768),
  match_threshold float default 0.85,
  match_count int default 3
)
returns table (
  id text,
  food_id text,
  meal_id text,
  display_name text,
  photo_url text,
  similarity float
)
language sql stable
as $$
  select
    fme.id,
    fme.food_id,
    fme.meal_id,
    fme.display_name,
    fme.photo_url,
    1 - (fme.embedding <=> query_embedding) as similarity
  from public.food_media_embeddings fme
  where 1 - (fme.embedding <=> query_embedding) >= match_threshold
  order by fme.embedding <=> query_embedding
  limit match_count;
$$;
