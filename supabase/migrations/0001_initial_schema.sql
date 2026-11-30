-- ADX Connect - Initial PostgreSQL Schema
-- All core tables with UUID PKs, foreign keys, constraints, and indexes.

create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- 1. Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (username ~ '^[a-zA-Z0-9_]{3,30}$'),
  full_name text not null default '',
  bio text not null default '',
  avatar_url text,
  cover_url text,
  location text,
  website text,
  is_verified boolean not null default false,
  is_private boolean not null default false,
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'banned')),
  status_reason text,
  followers_count integer not null default 0 check (followers_count >= 0),
  following_count integer not null default 0 check (following_count >= 0),
  friends_count integer not null default 0 check (friends_count >= 0),
  posts_count integer not null default 0 check (posts_count >= 0),
  onboarding_completed boolean not null default false,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Separate trusted role table (never writable via public signup)
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'moderator', 'admin', 'super_admin')),
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. User Settings
create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  email_notifications boolean not null default true,
  push_notifications boolean not null default true,
  notify_likes boolean not null default true,
  notify_comments boolean not null default true,
  notify_follows boolean not null default true,
  notify_friend_requests boolean not null default true,
  notify_messages boolean not null default true,
  notify_groups boolean not null default true,
  notify_mentions boolean not null default true,
  notify_announcements boolean not null default true,
  allow_messages_from text not null default 'everyone' check (allow_messages_from in ('everyone', 'friends', 'none')),
  show_online_status boolean not null default true,
  profile_visibility text not null default 'public' check (profile_visibility in ('public', 'friends', 'private')),
  ai_suggestions_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 3. Posts (includes standard posts, reels, and shared posts)
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  visibility text not null default 'public' check (visibility in ('public', 'friends', 'private')),
  post_type text not null default 'standard' check (post_type in ('standard', 'reel', 'share')),
  shared_post_id uuid references public.posts(id) on delete set null,
  location text,
  link_url text,
  link_title text,
  link_description text,
  link_image text,
  hashtags text[] not null default '{}',
  mentions uuid[] not null default '{}',
  likes_count integer not null default 0 check (likes_count >= 0),
  comments_count integer not null default 0 check (comments_count >= 0),
  shares_count integer not null default 0 check (shares_count >= 0),
  views_count integer not null default 0 check (views_count >= 0),
  is_hidden boolean not null default false,
  is_flagged boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Post Media
create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  media_url text not null,
  storage_path text,
  media_type text not null check (media_type in ('image', 'video')),
  width integer,
  height integer,
  duration_seconds integer,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Hidden posts per user
create table if not exists public.post_hides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, post_id)
);

-- 6. Comments (created before likes so likes can reference comments)
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  content text not null check (char_length(trim(content)) > 0),
  likes_count integer not null default 0 check (likes_count >= 0),
  replies_count integer not null default 0 check (replies_count >= 0),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Likes (for posts and comments)
create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((post_id is not null and comment_id is null) or (post_id is null and comment_id is not null))
);
create unique index if not exists likes_user_post_unique on public.likes (user_id, post_id) where post_id is not null;
create unique index if not exists likes_user_comment_unique on public.likes (user_id, comment_id) where comment_id is not null;

-- 7. Follows
create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (follower_id, following_id),
  check (follower_id <> following_id)
);

-- 8. Friendships (symmetric pairs for fast querying)
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, friend_id),
  check (user_id <> friend_id)
);

-- 9. Friend Requests
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (sender_id, receiver_id),
  check (sender_id <> receiver_id)
);

-- 10. Saved Posts
create table if not exists public.saved_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, post_id)
);

-- 11. Stories (24h expiration)
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  media_url text not null,
  storage_path text,
  media_type text not null check (media_type in ('image', 'video')),
  caption text,
  views_count integer not null default 0 check (views_count >= 0),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

-- 12. Story Views
create table if not exists public.story_views (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  reaction text,
  reply_text text,
  viewed_at timestamptz not null default now(),
  unique (story_id, viewer_id)
);

-- 13. Conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  title text,
  avatar_url text,
  created_by uuid references public.profiles(id) on delete set null,
  last_message_at timestamptz not null default now(),
  last_message_preview text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 14. Conversation Members
create table if not exists public.conversation_members (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  last_read_at timestamptz not null default now(),
  is_muted boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (conversation_id, user_id)
);

-- 15. Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  attachment_url text,
  attachment_path text,
  attachment_type text check (attachment_type in ('image', 'file', 'audio', 'video')),
  attachment_name text,
  attachment_size integer,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 16. Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('like', 'comment', 'reply', 'friend_request', 'friend_accept', 'follow', 'message', 'group_invite', 'mention', 'announcement')),
  entity_type text,
  entity_id uuid,
  title text,
  body text,
  link_url text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 17. Groups
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  description text not null default '',
  cover_url text,
  avatar_url text,
  privacy text not null default 'public' check (privacy in ('public', 'private')),
  category text not null default 'General',
  created_by uuid not null references public.profiles(id) on delete cascade,
  members_count integer not null default 1 check (members_count >= 0),
  posts_count integer not null default 0 check (posts_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 18. Group Members
create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'moderator', 'member')),
  status text not null default 'active' check (status in ('active', 'pending', 'banned')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

-- 19. Group Posts
create table if not exists public.group_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  media_urls text[] not null default '{}',
  is_announcement boolean not null default false,
  likes_count integer not null default 0 check (likes_count >= 0),
  comments_count integer not null default 0 check (comments_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Group Post Comments
create table if not exists public.group_post_comments (
  id uuid primary key default gen_random_uuid(),
  group_post_id uuid not null references public.group_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) > 0),
  created_at timestamptz not null default now()
);

-- 20. Marketplace Listings
create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  price numeric(12, 2) not null check (price >= 0),
  currency text not null default 'USD',
  category text not null,
  condition text not null default 'good' check (condition in ('new', 'like_new', 'good', 'fair')),
  location text not null,
  images text[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'sold', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 21. Events
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  cover_url text,
  event_type text not null default 'in_person' check (event_type in ('in_person', 'online', 'hybrid')),
  location text,
  online_url text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  category text not null default 'Community',
  going_count integer not null default 1 check (going_count >= 0),
  interested_count integer not null default 0 check (interested_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 22. Event Attendees
create table if not exists public.event_attendees (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('going', 'interested')),
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

-- 23. Reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('user', 'post', 'comment', 'group', 'listing', 'message')),
  target_id uuid not null,
  reason text not null,
  details text,
  ai_priority text not null default 'normal' check (ai_priority in ('low', 'normal', 'high', 'critical')),
  ai_notes text,
  status text not null default 'pending' check (status in ('pending', 'reviewing', 'resolved', 'dismissed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 24. User Blocks
create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- 25. Admin Announcements
create table if not exists public.admin_announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete set null,
  title text not null,
  content text not null,
  severity text not null default 'info' check (severity in ('info', 'update', 'warning', 'critical')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Platform Configuration (Admin managed)
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Indexes for performance & search
create index if not exists idx_profiles_username_trgm on public.profiles using gin (username gin_trgm_ops);
create index if not exists idx_profiles_full_name_trgm on public.profiles using gin (full_name gin_trgm_ops);
create index if not exists idx_posts_author_created on public.posts (author_id, created_at desc);
create index if not exists idx_posts_created_at on public.posts (created_at desc);
create index if not exists idx_posts_type_created on public.posts (post_type, created_at desc);
create index if not exists idx_posts_hashtags on public.posts using gin (hashtags);
create index if not exists idx_post_media_post on public.post_media (post_id, sort_order);
create index if not exists idx_comments_post_created on public.comments (post_id, created_at asc);
create index if not exists idx_comments_parent on public.comments (parent_id);
create index if not exists idx_follows_follower on public.follows (follower_id);
create index if not exists idx_follows_following on public.follows (following_id);
create index if not exists idx_friendships_user on public.friendships (user_id);
create index if not exists idx_friend_requests_receiver on public.friend_requests (receiver_id, status);
create index if not exists idx_stories_author_expires on public.stories (author_id, expires_at desc);
create index if not exists idx_stories_expires on public.stories (expires_at);
create index if not exists idx_conv_members_user on public.conversation_members (user_id);
create index if not exists idx_messages_conv_created on public.messages (conversation_id, created_at desc);
create index if not exists idx_notifications_recipient_created on public.notifications (recipient_id, created_at desc);
create index if not exists idx_notifications_unread on public.notifications (recipient_id, is_read) where is_read = false;
create index if not exists idx_groups_slug on public.groups (slug);
create index if not exists idx_group_posts_group_created on public.group_posts (group_id, created_at desc);
create index if not exists idx_marketplace_category_status on public.marketplace_listings (category, status, created_at desc);
create index if not exists idx_events_starts_at on public.events (starts_at asc);
create index if not exists idx_reports_status_priority on public.reports (status, ai_priority, created_at desc);
