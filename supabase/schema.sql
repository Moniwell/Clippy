-- Clippy — Supabase schema (prepared, not yet wired up).
-- Mirrors src/lib/types.ts. The prototype stores the same shapes in localStorage;
-- port src/lib/store/store.ts (`db.*`) to these tables when connecting Supabase.

create extension if not exists "pgcrypto";

create type workspace_type as enum ('creator', 'agency');
create type aspect_ratio as enum ('9:16', '16:9', '1:1');
create type job_status as enum ('queued', 'in_progress', 'internal_review', 'client_review', 'approved', 'completed');
create type job_priority as enum ('low', 'medium', 'high', 'urgent');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  email text not null,
  preferences jsonb not null default '{}'::jsonb, -- EditingPreferences
  created_at timestamptz not null default now()
);

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type workspace_type not null,
  plan text not null default 'free',            -- free|creator|pro|starter|growth|scale
  owner_id uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

create table workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid references profiles(id),          -- null until an invite is accepted
  name text not null,
  email text not null,
  role text not null check (role in ('Owner', 'Producer', 'Editor', 'Reviewer')),
  status text not null default 'available' check (status in ('available', 'busy', 'away')),
  created_at timestamptz not null default now()
);

create table clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  email text not null,
  company text not null,
  brand jsonb not null default '{}'::jsonb,      -- BrandPreferences
  created_at timestamptz not null default now()
);

create table projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  name text not null,
  aspect aspect_ratio not null default '9:16',
  source_path text not null,                     -- Supabase Storage object path
  source_file_name text not null,
  source_mime_type text,
  source_duration numeric not null,
  source_size_bytes bigint not null,
  thumbnail_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table clips (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  title text not null,
  start_sec numeric not null,
  end_sec numeric not null check (end_sec > start_sec),
  reason text,
  score int,
  origin text not null check (origin in ('ai_suggestion', 'demo_suggestion', 'placeholder', 'manual')),
  caption_text text not null default '',
  caption_style text not null default 'bold',
  caption_size text not null default 'm',
  caption_position text not null default 'bottom',
  captions_enabled boolean not null default true,
  aspect aspect_ratio not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table exports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  clip_id uuid references clips(id) on delete set null,
  clip_title text not null,
  aspect aspect_ratio not null,
  format text not null,
  size_bytes bigint not null,
  duration_sec numeric not null,
  file_path text,                                -- set by the server-side renderer
  created_at timestamptz not null default now()
);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  project_id uuid references projects(id) on delete set null,
  clip_id uuid references clips(id) on delete set null,
  assignee_id uuid references workspace_members(id) on delete set null,
  name text not null,
  due_date date not null,
  priority job_priority not null default 'medium',
  status job_status not null default 'queued',
  revision_requested boolean not null default false,
  share_token text not null unique default encode(gen_random_bytes(12), 'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table job_feedback (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id) on delete cascade,
  author text not null,
  kind text not null check (kind in ('comment', 'revision', 'approval')),
  text text not null,
  created_at timestamptz not null default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid references profiles(id),
  title text not null,
  body text not null,
  href text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table activity (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  actor text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create table assistant_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references profiles(id),
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  meta jsonb not null default '{}'::jsonb,       -- performed actions, suggested actions
  created_at timestamptz not null default now()
);

-- Row level security: members can access their workspace's rows.
create or replace function is_member(ws uuid) returns boolean language sql stable as $$
  select exists (
    select 1 from workspaces w where w.id = ws and w.owner_id = auth.uid()
  ) or exists (
    select 1 from workspace_members m where m.workspace_id = ws and m.user_id = auth.uid()
  );
$$;

alter table workspaces enable row level security;
alter table workspace_members enable row level security;
alter table clients enable row level security;
alter table projects enable row level security;
alter table clips enable row level security;
alter table exports enable row level security;
alter table jobs enable row level security;
alter table job_feedback enable row level security;
alter table notifications enable row level security;
alter table activity enable row level security;
alter table assistant_messages enable row level security;

create policy "members" on workspaces for all using (is_member(id));
create policy "members" on workspace_members for all using (is_member(workspace_id));
create policy "members" on clients for all using (is_member(workspace_id));
create policy "members" on projects for all using (is_member(workspace_id));
create policy "members" on clips for all using (is_member((select workspace_id from projects p where p.id = project_id)));
create policy "members" on exports for all using (is_member((select workspace_id from projects p where p.id = project_id)));
create policy "members" on jobs for all using (is_member(workspace_id));
create policy "members" on job_feedback for all using (is_member((select workspace_id from jobs j where j.id = job_id)));
create policy "members" on notifications for all using (is_member(workspace_id));
create policy "members" on activity for all using (is_member(workspace_id));
create policy "own messages" on assistant_messages for all using (user_id = auth.uid());
-- Client review links (share_token) should be served by a server route using the service role,
-- exposing only the single job and its clip.
