-- ADX Connect - Functions, Triggers, Realtime, and Row Level Security (RLS)

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.is_admin(check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = check_user_id
      and role in ('admin', 'super_admin')
  );
$$;

create or replace function public.is_moderator_or_admin(check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = check_user_id
      and role in ('moderator', 'admin', 'super_admin')
  );
$$;

create or replace function public.is_blocked(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = user_a and blocked_id = user_b)
       or (blocker_id = user_b and blocked_id = user_a)
  );
$$;

create or replace function public.are_friends(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.friendships
    where user_id = user_a and friend_id = user_b
  );
$$;

create or replace function public.is_conversation_member(conv_id uuid, check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = conv_id and user_id = check_user_id
  );
$$;

create or replace function public.is_group_member(target_group_id uuid, check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = target_group_id and user_id = check_user_id and status = 'active'
  );
$$;

create or replace function public.is_group_moderator(target_group_id uuid, check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = target_group_id
      and user_id = check_user_id
      and status = 'active'
      and role in ('owner', 'moderator')
  );
$$;

-- ============================================================================
-- AUTH TRIGGER: Auto-provision profile, user_settings, and 'user' role
-- Never accepts role from client signup metadata!
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  final_username text;
  suffix_num integer := 0;
begin
  base_username := regexp_replace(
    lower(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1), 'user')),
    '[^a-z0-9_]',
    '',
    'g'
  );
  if char_length(base_username) < 3 then
    base_username := 'adx_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  base_username := substr(base_username, 1, 24);
  final_username := base_username;

  while exists (select 1 from public.profiles where username = final_username) loop
    suffix_num := suffix_num + 1;
    final_username := substr(base_username, 1, 20) || '_' || suffix_num::text;
  end loop;

  insert into public.profiles (id, username, full_name, avatar_url)
  values (
    new.id,
    final_username,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- COUNTER & ACTIVITY TRIGGERS
-- ============================================================================

-- Updated_at triggers
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'user_roles', 'user_settings', 'posts', 'comments',
    'friend_requests', 'conversations', 'messages', 'groups',
    'group_posts', 'marketplace_listings', 'events', 'reports', 'admin_announcements'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.handle_updated_at()', tbl, tbl);
  end loop;
end $$;

-- Post count on profiles
create or replace function public.sync_profile_posts_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set posts_count = posts_count + 1 where id = new.author_id;
  elsif tg_op = 'DELETE' then
    update public.profiles set posts_count = greatest(0, posts_count - 1) where id = old.author_id;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_posts_count on public.posts;
create trigger trg_posts_count after insert or delete on public.posts
  for each row execute function public.sync_profile_posts_count();

-- Likes count on posts and comments + notification
create or replace function public.sync_likes_count()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  target_owner uuid;
begin
  if tg_op = 'INSERT' then
    if new.post_id is not null then
      update public.posts set likes_count = likes_count + 1 where id = new.post_id returning author_id into target_owner;
      if target_owner is not null and target_owner <> new.user_id then
        insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id, title, link_url)
        values (target_owner, new.user_id, 'like', 'post', new.post_id, 'liked your post', '/home?post=' || new.post_id);
      end if;
    elsif new.comment_id is not null then
      update public.comments set likes_count = likes_count + 1 where id = new.comment_id;
    end if;
  elsif tg_op = 'DELETE' then
    if old.post_id is not null then
      update public.posts set likes_count = greatest(0, likes_count - 1) where id = old.post_id;
    elsif old.comment_id is not null then
      update public.comments set likes_count = greatest(0, likes_count - 1) where id = old.comment_id;
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_likes_count on public.likes;
create trigger trg_likes_count after insert or delete on public.likes
  for each row execute function public.sync_likes_count();

-- Comments count & replies count + notification
create or replace function public.sync_comments_count()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  post_owner uuid;
  parent_owner uuid;
begin
  if tg_op = 'INSERT' then
    update public.posts set comments_count = comments_count + 1 where id = new.post_id returning author_id into post_owner;
    if new.parent_id is not null then
      update public.comments set replies_count = replies_count + 1 where id = new.parent_id returning author_id into parent_owner;
      if parent_owner is not null and parent_owner <> new.author_id then
        insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id, title, body, link_url)
        values (parent_owner, new.author_id, 'reply', 'comment', new.id, 'replied to your comment', left(new.content, 120), '/home?post=' || new.post_id);
      end if;
    elsif post_owner is not null and post_owner <> new.author_id then
      insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id, title, body, link_url)
      values (post_owner, new.author_id, 'comment', 'post', new.post_id, 'commented on your post', left(new.content, 120), '/home?post=' || new.post_id);
    end if;
  elsif tg_op = 'DELETE' then
    update public.posts set comments_count = greatest(0, comments_count - 1) where id = old.post_id;
    if old.parent_id is not null then
      update public.comments set replies_count = greatest(0, replies_count - 1) where id = old.parent_id;
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_comments_count on public.comments;
create trigger trg_comments_count after insert or delete on public.comments
  for each row execute function public.sync_comments_count();

-- Follows count + notification
create or replace function public.sync_follows_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set following_count = following_count + 1 where id = new.follower_id;
    update public.profiles set followers_count = followers_count + 1 where id = new.following_id;
    insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id, title, link_url)
    values (new.following_id, new.follower_id, 'follow', 'profile', new.follower_id, 'started following you', '/friends');
  elsif tg_op = 'DELETE' then
    update public.profiles set following_count = greatest(0, following_count - 1) where id = old.follower_id;
    update public.profiles set followers_count = greatest(0, followers_count - 1) where id = old.following_id;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_follows_count on public.follows;
create trigger trg_follows_count after insert or delete on public.follows
  for each row execute function public.sync_follows_count();

-- Friendships count
create or replace function public.sync_friendships_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set friends_count = friends_count + 1 where id = new.user_id;
  elsif tg_op = 'DELETE' then
    update public.profiles set friends_count = greatest(0, friends_count - 1) where id = old.user_id;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_friendships_count on public.friendships;
create trigger trg_friendships_count after insert or delete on public.friendships
  for each row execute function public.sync_friendships_count();

-- Safe RPC to accept/reject friend requests atomically
create or replace function public.respond_friend_request(request_id uuid, action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  req record;
begin
  select * into req from public.friend_requests where id = request_id;
  if not found then
    raise exception 'Friend request not found';
  end if;

  if action = 'accept' then
    if req.receiver_id <> auth.uid() then
      raise exception 'Not authorized to accept this request';
    end if;
    update public.friend_requests set status = 'accepted' where id = request_id;
    insert into public.friendships (user_id, friend_id) values (req.sender_id, req.receiver_id) on conflict do nothing;
    insert into public.friendships (user_id, friend_id) values (req.receiver_id, req.sender_id) on conflict do nothing;
    insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id, title, link_url)
    values (req.sender_id, req.receiver_id, 'friend_accept', 'profile', req.receiver_id, 'accepted your friend request', '/friends');
  elsif action = 'reject' then
    if req.receiver_id <> auth.uid() then
      raise exception 'Not authorized to reject this request';
    end if;
    update public.friend_requests set status = 'rejected' where id = request_id;
  elsif action = 'cancel' then
    if req.sender_id <> auth.uid() then
      raise exception 'Not authorized to cancel this request';
    end if;
    update public.friend_requests set status = 'cancelled' where id = request_id;
  else
    raise exception 'Invalid action';
  end if;
end;
$$;

-- Safe RPC to remove friendship symmetrically
create or replace function public.remove_friendship(target_friend_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.friendships
  where (user_id = auth.uid() and friend_id = target_friend_id)
     or (user_id = target_friend_id and friend_id = auth.uid());
end;
$$;

-- Safe RPC to find or create a 1:1 conversation
create or replace function public.get_or_create_direct_conversation(other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_conv_id uuid;
  new_conv_id uuid;
begin
  if auth.uid() is null or auth.uid() = other_user_id then
    raise exception 'Invalid conversation target';
  end if;

  if public.is_blocked(auth.uid(), other_user_id) then
    raise exception 'Cannot message blocked user';
  end if;

  select c.id into existing_conv_id
  from public.conversations c
  join public.conversation_members cm1 on cm1.conversation_id = c.id and cm1.user_id = auth.uid()
  join public.conversation_members cm2 on cm2.conversation_id = c.id and cm2.user_id = other_user_id
  where c.is_group = false
  limit 1;

  if existing_conv_id is not null then
    return existing_conv_id;
  end if;

  insert into public.conversations (is_group, created_by)
  values (false, auth.uid())
  returning id into new_conv_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values (new_conv_id, auth.uid(), 'member'), (new_conv_id, other_user_id, 'member');

  return new_conv_id;
end;
$$;

-- Sync conversation last_message + notify recipients
create or replace function public.sync_conversation_last_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  member_rec record;
  preview text;
begin
  preview := case
    when char_length(trim(new.content)) > 0 then left(new.content, 80)
    when new.attachment_type is not null then '[' || new.attachment_type || ']'
    else 'New message'
  end;

  update public.conversations
  set last_message_at = new.created_at,
      last_message_preview = preview
  where id = new.conversation_id;

  for member_rec in
    select user_id from public.conversation_members
    where conversation_id = new.conversation_id and user_id <> new.sender_id and is_muted = false
  loop
    insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id, title, body, link_url)
    values (member_rec.user_id, new.sender_id, 'message', 'conversation', new.conversation_id, 'sent you a message', preview, '/messages?c=' || new.conversation_id);
  end loop;

  return new;
end;
$$;
drop trigger if exists trg_messages_sync on public.messages;
create trigger trg_messages_sync after insert on public.messages
  for each row execute function public.sync_conversation_last_message();

-- Group member count & auto-owner on group create
create or replace function public.handle_group_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.group_members (group_id, user_id, role, status)
  values (new.id, new.created_by, 'owner', 'active')
  on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists trg_group_created on public.groups;
create trigger trg_group_created after insert on public.groups
  for each row execute function public.handle_group_created();

create or replace function public.sync_group_members_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.status = 'active' then
    update public.groups set members_count = (select count(*) from public.group_members where group_id = new.group_id and status = 'active') where id = new.group_id;
  elsif tg_op = 'UPDATE' then
    update public.groups set members_count = (select count(*) from public.group_members where group_id = new.group_id and status = 'active') where id = new.group_id;
  elsif tg_op = 'DELETE' then
    update public.groups set members_count = (select count(*) from public.group_members where group_id = old.group_id and status = 'active') where id = old.group_id;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_group_members_count on public.group_members;
create trigger trg_group_members_count after insert or update or delete on public.group_members
  for each row execute function public.sync_group_members_count();

-- Story view count trigger
create or replace function public.sync_story_views_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.stories set views_count = views_count + 1 where id = new.story_id;
  return null;
end;
$$;
drop trigger if exists trg_story_views_count on public.story_views;
create trigger trg_story_views_count after insert on public.story_views
  for each row execute function public.sync_story_views_count();

-- Event attendee counts trigger
create or replace function public.sync_event_counts()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  eid uuid := coalesce(new.event_id, old.event_id);
begin
  update public.events
  set going_count = (select count(*) from public.event_attendees where event_id = eid and status = 'going'),
      interested_count = (select count(*) from public.event_attendees where event_id = eid and status = 'interested')
  where id = eid;
  return null;
end;
$$;
drop trigger if exists trg_event_attendees_count on public.event_attendees;
create trigger trg_event_attendees_count after insert or update or delete on public.event_attendees
  for each row execute function public.sync_event_counts();

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_settings enable row level security;
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.post_hides enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.follows enable row level security;
alter table public.friendships enable row level security;
alter table public.friend_requests enable row level security;
alter table public.saved_posts enable row level security;
alter table public.stories enable row level security;
alter table public.story_views enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_posts enable row level security;
alter table public.group_post_comments enable row level security;
alter table public.marketplace_listings enable row level security;
alter table public.events enable row level security;
alter table public.event_attendees enable row level security;
alter table public.reports enable row level security;
alter table public.user_blocks enable row level security;
alter table public.admin_announcements enable row level security;
alter table public.platform_settings enable row level security;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- Profiles
create policy "Profiles readable unless blocked or banned"
  on public.profiles for select
  using (
    (account_status = 'active' and not public.is_blocked(auth.uid(), id))
    or id = auth.uid()
    or public.is_moderator_or_admin()
  );

create policy "Users can update own profile (not status)"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "Admins can update any profile"
  on public.profiles for update
  using (public.is_admin());

-- User Roles (Strict: read own or admin; only super_admin/service_role writes)
create policy "Users can read own role"
  on public.user_roles for select
  using (user_id = auth.uid() or public.is_admin());

create policy "Only super_admins can manage roles"
  on public.user_roles for all
  using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'super_admin'));

-- User Settings
create policy "Users manage own settings"
  on public.user_settings for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Posts
create policy "Posts visibility enforcement"
  on public.posts for select
  using (
    public.is_moderator_or_admin()
    or (
      is_hidden = false
      and not public.is_blocked(auth.uid(), author_id)
      and (
        author_id = auth.uid()
        or visibility = 'public'
        or (visibility = 'friends' and public.are_friends(auth.uid(), author_id))
      )
    )
  );

create policy "Authenticated users create own posts"
  on public.posts for insert
  with check (auth.uid() = author_id);

create policy "Authors or admins update posts"
  on public.posts for update
  using (author_id = auth.uid() or public.is_moderator_or_admin())
  with check (author_id = auth.uid() or public.is_moderator_or_admin());

create policy "Authors or admins delete posts"
  on public.posts for delete
  using (author_id = auth.uid() or public.is_moderator_or_admin());

-- Post Media
create policy "Post media readable if parent post readable"
  on public.post_media for select
  using (exists (select 1 from public.posts p where p.id = post_id));

create policy "Post authors manage own media"
  on public.post_media for all
  using (exists (select 1 from public.posts p where p.id = post_id and (p.author_id = auth.uid() or public.is_moderator_or_admin())))
  with check (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));

-- Post Hides
create policy "Users manage own hidden posts"
  on public.post_hides for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Comments
create policy "Comments readable on visible posts"
  on public.comments for select
  using (
    (is_hidden = false or author_id = auth.uid() or public.is_moderator_or_admin())
    and not public.is_blocked(auth.uid(), author_id)
    and exists (select 1 from public.posts p where p.id = post_id)
  );

create policy "Authenticated users create comments"
  on public.comments for insert
  with check (auth.uid() = author_id);

create policy "Authors or admins update/delete comments"
  on public.comments for update
  using (author_id = auth.uid() or public.is_moderator_or_admin());

create policy "Authors or admins delete comments"
  on public.comments for delete
  using (author_id = auth.uid() or public.is_moderator_or_admin());

-- Likes
create policy "Likes readable by all"
  on public.likes for select using (true);

create policy "Users manage own likes"
  on public.likes for insert with check (auth.uid() = user_id);

create policy "Users delete own likes"
  on public.likes for delete using (auth.uid() = user_id);

-- Follows
create policy "Follows readable"
  on public.follows for select using (true);

create policy "Users manage own follows"
  on public.follows for insert with check (auth.uid() = follower_id and not public.is_blocked(follower_id, following_id));

create policy "Users unfollow"
  on public.follows for delete using (auth.uid() = follower_id);

-- Friendships
create policy "Friendships readable"
  on public.friendships for select using (true);

create policy "Users can delete own friendships via RPC or direct"
  on public.friendships for delete using (auth.uid() = user_id or auth.uid() = friend_id);

-- Friend Requests
create policy "Users see own friend requests"
  on public.friend_requests for select
  using (sender_id = auth.uid() or receiver_id = auth.uid());

create policy "Users send friend requests"
  on public.friend_requests for insert
  with check (auth.uid() = sender_id and not public.is_blocked(sender_id, receiver_id));

create policy "Participants update friend requests"
  on public.friend_requests for update
  using (sender_id = auth.uid() or receiver_id = auth.uid());

-- Saved Posts
create policy "Users manage own saved posts"
  on public.saved_posts for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Stories
create policy "Active stories readable by authenticated users"
  on public.stories for select
  using (
    expires_at > now()
    and not public.is_blocked(auth.uid(), author_id)
  );

create policy "Users create own stories"
  on public.stories for insert with check (auth.uid() = author_id);

create policy "Authors or admins delete stories"
  on public.stories for delete using (auth.uid() = author_id or public.is_moderator_or_admin());

-- Story Views
create policy "Story author and viewer see story views"
  on public.story_views for select
  using (
    viewer_id = auth.uid()
    or exists (select 1 from public.stories s where s.id = story_id and s.author_id = auth.uid())
  );

create policy "Authenticated users record story views"
  on public.story_views for insert with check (auth.uid() = viewer_id);

create policy "Viewers update own story reaction/reply"
  on public.story_views for update using (auth.uid() = viewer_id);

-- Conversations & Messages (Strictly private to members!)
create policy "Members read own conversations"
  on public.conversations for select
  using (public.is_conversation_member(id));

create policy "Authenticated users create conversations"
  on public.conversations for insert
  with check (auth.uid() = created_by);

create policy "Members update conversation metadata"
  on public.conversations for update
  using (public.is_conversation_member(id));

create policy "Members read conversation members"
  on public.conversation_members for select
  using (public.is_conversation_member(conversation_id));

create policy "Users join or add members when creator/admin"
  on public.conversation_members for insert
  with check (
    user_id = auth.uid()
    or exists (select 1 from public.conversations c where c.id = conversation_id and c.created_by = auth.uid())
  );

create policy "Members update own read cursor"
  on public.conversation_members for update
  using (user_id = auth.uid());

create policy "Members read messages in their conversations"
  on public.messages for select
  using (public.is_conversation_member(conversation_id));

create policy "Members send messages in their conversations"
  on public.messages for insert
  with check (auth.uid() = sender_id and public.is_conversation_member(conversation_id));

create policy "Senders soft-delete or edit own messages"
  on public.messages for update
  using (auth.uid() = sender_id);

-- Notifications
create policy "Users read own notifications"
  on public.notifications for select using (recipient_id = auth.uid());

create policy "Users mark own notifications read"
  on public.notifications for update using (recipient_id = auth.uid());

create policy "Authenticated users or admins create notifications"
  on public.notifications for insert with check (auth.uid() = actor_id or public.is_admin());

-- Groups
create policy "Public groups readable by all; private by members"
  on public.groups for select
  using (privacy = 'public' or created_by = auth.uid() or public.is_group_member(id) or public.is_moderator_or_admin());

create policy "Authenticated users create groups"
  on public.groups for insert with check (auth.uid() = created_by);

create policy "Group owners/mods or admins update group"
  on public.groups for update
  using (public.is_group_moderator(id) or public.is_admin());

create policy "Group owners or admins delete group"
  on public.groups for delete
  using (created_by = auth.uid() or public.is_admin());

-- Group Members
create policy "Group members readable for accessible groups"
  on public.group_members for select
  using (
    user_id = auth.uid()
    or exists (select 1 from public.groups g where g.id = group_id and g.privacy = 'public')
    or public.is_group_member(group_id)
    or public.is_moderator_or_admin()
  );

create policy "Users join public groups or request private groups"
  on public.group_members for insert
  with check (
    auth.uid() = user_id
    and (
      role = 'member'
      or exists (select 1 from public.groups g where g.id = group_id and g.created_by = auth.uid())
    )
  );

create policy "Group mods manage members"
  on public.group_members for update
  using (public.is_group_moderator(group_id) or public.is_admin());

create policy "Users leave group or mods remove members"
  on public.group_members for delete
  using (user_id = auth.uid() or public.is_group_moderator(group_id) or public.is_admin());

-- Group Posts & Comments
create policy "Group posts readable by members or public group viewers"
  on public.group_posts for select
  using (
    exists (select 1 from public.groups g where g.id = group_id and g.privacy = 'public')
    or public.is_group_member(group_id)
    or public.is_moderator_or_admin()
  );

create policy "Active group members create group posts"
  on public.group_posts for insert
  with check (auth.uid() = author_id and public.is_group_member(group_id));

create policy "Authors or mods delete group posts"
  on public.group_posts for delete
  using (author_id = auth.uid() or public.is_group_moderator(group_id) or public.is_moderator_or_admin());

create policy "Group post comments readable"
  on public.group_post_comments for select
  using (exists (select 1 from public.group_posts gp where gp.id = group_post_id));

create policy "Group members comment on group posts"
  on public.group_post_comments for insert
  with check (auth.uid() = author_id);

-- Marketplace Listings
create policy "Active listings readable by all"
  on public.marketplace_listings for select
  using (status <> 'removed' or seller_id = auth.uid() or public.is_moderator_or_admin());

create policy "Users create own listings"
  on public.marketplace_listings for insert with check (auth.uid() = seller_id);

create policy "Sellers or admins update listings"
  on public.marketplace_listings for update using (seller_id = auth.uid() or public.is_moderator_or_admin());

create policy "Sellers or admins delete listings"
  on public.marketplace_listings for delete using (seller_id = auth.uid() or public.is_moderator_or_admin());

-- Events
create policy "Events readable by all"
  on public.events for select using (true);

create policy "Users create events"
  on public.events for insert with check (auth.uid() = creator_id);

create policy "Creators or admins update events"
  on public.events for update using (creator_id = auth.uid() or public.is_admin());

create policy "Creators or admins delete events"
  on public.events for delete using (creator_id = auth.uid() or public.is_admin());

create policy "Event attendees readable"
  on public.event_attendees for select using (true);

create policy "Users RSVP to events"
  on public.event_attendees for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Reports (Reporters see own; mods/admins see all)
create policy "Reporters see own reports; mods see all"
  on public.reports for select
  using (reporter_id = auth.uid() or public.is_moderator_or_admin());

create policy "Authenticated users file reports"
  on public.reports for insert with check (auth.uid() = reporter_id);

create policy "Mods/admins review reports"
  on public.reports for update using (public.is_moderator_or_admin());

-- User Blocks
create policy "Users manage own blocks"
  on public.user_blocks for all
  using (blocker_id = auth.uid())
  with check (blocker_id = auth.uid());

-- Admin Announcements & Platform Settings
create policy "Active announcements readable by all"
  on public.admin_announcements for select
  using (is_active = true or public.is_admin());

create policy "Admins manage announcements"
  on public.admin_announcements for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Platform settings readable by authenticated users"
  on public.platform_settings for select using (true);

create policy "Admins manage platform settings"
  on public.platform_settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================================
-- REALTIME PUBLICATION
-- ============================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
    alter publication supabase_realtime add table public.notifications;
    alter publication supabase_realtime add table public.conversations;
  end if;
exception when others then
  null;
end $$;
