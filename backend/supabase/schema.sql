-- =============================================================================
-- SparkSphere — Complete Supabase PostgreSQL Schema
-- Paste and run this file in: Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

-- Enable UUID generation (and optional pgvector for vector similarity indexing)
create extension if not exists pgcrypto;
create extension if not exists vector;

-- Reusable trigger to keep updated_at fresh on every row update
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. USERS (Module 1: Auth & Profile)
-- -----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  email text not null unique,
  password_hash text not null,
  role text not null default 'student' check (role in ('student', 'mentor', 'admin')),
  college text not null default '',
  skills text[] not null default '{}',
  interests text[] not null default '{}',
  bio text not null default '',
  avatar_color text not null default '#4F46E5',
  is_blocked boolean not null default false,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_role_blocked on public.users (role, is_blocked);
create index if not exists idx_users_email_lower on public.users (lower(email));

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. IDEAS (Modules 2, 3, 4, 5, 6, 7, 8, 9)
-- -----------------------------------------------------------------------------
create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 5 and 140),
  description text not null,
  category text not null,
  tags text[] not null default '{}',
  problem_statement text not null,
  expected_impact text not null,
  status text not null default 'Draft'
    check (status in ('Draft', 'Submitted', 'Under Review', 'In Progress', 'Completed')),
  status_history jsonb not null default '[]'::jsonb,
  owner_id uuid not null references public.users(id) on delete cascade,
  team_member_ids uuid[] not null default '{}',
  assigned_mentor_id uuid references public.users(id) on delete set null,
  team_size integer not null default 2 check (team_size between 1 and 20),
  budget_usd numeric(12, 2) not null default 0 check (budget_usd >= 0),

  -- Module 3: Multi-source exploration
  extracted_keywords text[] not null default '{}',
  saved_sources jsonb not null default '[]'::jsonb,

  -- Module 4: AI Insight Engine output { summaries, keyPoints, trends, gaps, ... }
  ai_insights jsonb not null default '{}'::jsonb,

  -- Module 5: AI Evaluation & Similarity Search
  evaluation jsonb not null default '{}'::jsonb,
  -- Flexible float array supports 256-dim local, 768-dim Gemini, and 1536-dim OpenAI embeddings seamlessly
  embedding double precision[] not null default '{}',

  -- Module 6: Resource Optimization results
  recommended_resources jsonb not null default '{}'::jsonb,

  -- Module 7: Mentor feedback aggregates
  mentor_rating_avg numeric(3, 1) not null default 0,
  mentor_feedback_count integer not null default 0,

  -- Module 9: Content moderation
  is_flagged boolean not null default false,
  flag_reason text not null default '',
  reported_by jsonb not null default '[]'::jsonb,
  is_removed boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ideas_owner_status on public.ideas (owner_id, status);
create index if not exists idx_ideas_category_status_created on public.ideas (category, status, created_at desc);
create index if not exists idx_ideas_mentor on public.ideas (assigned_mentor_id);
create index if not exists idx_ideas_flagged_removed on public.ideas (is_flagged, is_removed);

drop trigger if exists trg_ideas_updated_at on public.ideas;
create trigger trg_ideas_updated_at
  before update on public.ideas
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. COMMENTS (Module 7: Real-Time Discussion Thread)
-- -----------------------------------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  author_id uuid not null references public.users(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 1500),
  parent_comment_id uuid references public.comments(id) on delete set null,
  is_flagged boolean not null default false,
  flag_reason text not null default '',
  reported_by jsonb not null default '[]'::jsonb,
  is_removed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_comments_idea_created on public.comments (idea_id, created_at asc);
create index if not exists idx_comments_flagged on public.comments (is_flagged, is_removed);

drop trigger if exists trg_comments_updated_at on public.comments;
create trigger trg_comments_updated_at
  before update on public.comments
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. MENTOR FEEDBACK (Module 7: Mentorship)
-- -----------------------------------------------------------------------------
create table if not exists public.mentor_feedback (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  mentor_id uuid not null references public.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  remarks text not null,
  strengths text[] not null default '{}',
  improvements text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_feedback_idea_created on public.mentor_feedback (idea_id, created_at desc);

drop trigger if exists trg_mentor_feedback_updated_at on public.mentor_feedback;
create trigger trg_mentor_feedback_updated_at
  before update on public.mentor_feedback
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. JOIN REQUESTS & INVITES (Module 7: Team Formation)
-- -----------------------------------------------------------------------------
create table if not exists public.join_requests (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  requester_id uuid not null references public.users(id) on delete cascade,
  type text not null default 'request' check (type in ('request', 'invite')),
  invited_by uuid references public.users(id) on delete set null,
  message text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_join_requests_idea_status on public.join_requests (idea_id, requester_id, status);

drop trigger if exists trg_join_requests_updated_at on public.join_requests;
create trigger trg_join_requests_updated_at
  before update on public.join_requests
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. NOTIFICATIONS (Module 7: In-App Notifications)
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.users(id) on delete cascade,
  sender_id uuid references public.users(id) on delete set null,
  type text not null,
  title text not null,
  message text not null,
  link text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notifications_recipient on public.notifications (recipient_id, is_read, created_at desc);

drop trigger if exists trg_notifications_updated_at on public.notifications;
create trigger trg_notifications_updated_at
  before update on public.notifications
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. AUDIT LOGS (Module 9: Admin Activity Trail)
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.users(id) on delete set null,
  actor_name text not null default 'System',
  actor_role text not null default 'system',
  action text not null,
  target_type text not null default '',
  target_id text not null default '',
  details text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  ip_address text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_action on public.audit_logs (action);

-- -----------------------------------------------------------------------------
-- 8. API METRICS (Module 9: System Monitoring & AI Usage Logs)
-- -----------------------------------------------------------------------------
create table if not exists public.api_metrics (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('api_request', 'ai_call', 'error')),
  method text not null default '',
  path text not null default '',
  status_code integer not null default 200,
  duration_ms integer not null default 0,
  user_id uuid references public.users(id) on delete set null,
  operation text not null default '',
  provider text not null default '',
  model text not null default '',
  estimated_tokens integer not null default 0,
  is_fallback boolean not null default false,
  error_message text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_api_metrics_kind_created on public.api_metrics (kind, created_at desc);

-- -----------------------------------------------------------------------------
-- 9. CACHE ENTRIES (Module 3: Multi-Source Exploration Cache)
-- -----------------------------------------------------------------------------
create table if not exists public.cache_entries (
  key text primary key,
  data jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_cache_entries_expires on public.cache_entries (expires_at);

-- -----------------------------------------------------------------------------
-- Security Note:
-- SparkSphere's Express backend uses SUPABASE_SERVICE_ROLE_KEY server-side,
-- enforcing JWT authentication and role checks in Express middleware.
-- Enable RLS on all tables so direct anon/public browser access is denied by default.
-- -----------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.ideas enable row level security;
alter table public.comments enable row level security;
alter table public.mentor_feedback enable row level security;
alter table public.join_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.api_metrics enable row level security;
alter table public.cache_entries enable row level security;
