-- ADX Connect - Storage Buckets & Strict Security Policies

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('covers', 'covers', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('posts', 'posts', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']),
  ('stories', 'stories', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']),
  ('reels', 'reels', true, 104857600, array['video/mp4', 'video/webm', 'video/quicktime']),
  ('messages', 'messages', false, 26214400, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'text/plain', 'video/mp4']),
  ('groups', 'groups', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('marketplace', 'marketplace', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public buckets read policy
create policy "Public media buckets readable"
  on storage.objects for select
  using (bucket_id in ('avatars', 'covers', 'posts', 'stories', 'reels', 'groups', 'marketplace'));

-- Users upload to their own folder (<user_id>/filename) in public buckets
create policy "Users upload to own folder in public buckets"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('avatars', 'covers', 'posts', 'stories', 'reels', 'groups', 'marketplace')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users update/delete only their own files
create policy "Users update own storage objects"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('avatars', 'covers', 'posts', 'stories', 'reels', 'groups', 'marketplace', 'messages')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users delete own storage objects"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('avatars', 'covers', 'posts', 'stories', 'reels', 'groups', 'marketplace', 'messages')
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_moderator_or_admin()
    )
  );

-- Private 'messages' bucket: path format <conversation_id>/<user_id>/<filename>
create policy "Conversation members read private message attachments"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'messages'
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id::text = (storage.foldername(name))[1]
        and cm.user_id = auth.uid()
    )
  );

create policy "Conversation members upload private message attachments"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'messages'
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id::text = (storage.foldername(name))[1]
        and cm.user_id = auth.uid()
    )
    and (storage.foldername(name))[2] = auth.uid()::text
  );
