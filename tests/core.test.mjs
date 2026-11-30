import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

test('all required SQL migrations exist and enable RLS', () => {
  const m1 = fs.readFileSync(path.join(root, 'supabase/migrations/0001_initial_schema.sql'), 'utf8');
  const m2 = fs.readFileSync(path.join(root, 'supabase/migrations/0002_rls_and_functions.sql'), 'utf8');
  const m3 = fs.readFileSync(path.join(root, 'supabase/migrations/0003_storage_buckets.sql'), 'utf8');

  const requiredTables = [
    'profiles', 'user_settings', 'posts', 'post_media', 'likes', 'comments',
    'follows', 'friendships', 'friend_requests', 'saved_posts', 'stories',
    'story_views', 'conversations', 'conversation_members', 'messages',
    'notifications', 'groups', 'group_members', 'group_posts',
    'marketplace_listings', 'events', 'event_attendees', 'reports',
    'user_blocks', 'admin_announcements', 'user_roles',
  ];

  for (const tbl of requiredTables) {
    assert.match(m1, new RegExp(`create table if not exists public\\.${tbl}\\b`), `Missing table ${tbl}`);
    assert.match(m2, new RegExp(`alter table public\\.${tbl} enable row level security`), `Missing RLS on ${tbl}`);
  }

  for (const bucket of ['avatars', 'covers', 'posts', 'stories', 'reels', 'messages', 'groups', 'marketplace']) {
    assert.match(m3, new RegExp(`'${bucket}'`), `Missing storage bucket ${bucket}`);
  }
});

test('no secrets or service role keys leaked in client code', () => {
  const srcDir = path.join(root, 'src');
  const walk = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    let files = [];
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files = files.concat(walk(full));
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
    }
    return files;
  };

  for (const file of walk(srcDir)) {
    const content = fs.readFileSync(file, 'utf8');
    if (content.includes("'use client'") || content.includes('"use client"')) {
      assert.ok(
        !content.includes('SUPABASE_SERVICE_ROLE_KEY'),
        `Client file ${file} must never reference SUPABASE_SERVICE_ROLE_KEY`
      );
      assert.ok(
        !content.includes('AI_API_KEY'),
        `Client file ${file} must never reference AI_API_KEY`
      );
    }
  }
});

test('required public, authenticated, and admin routes exist', () => {
  const expectedPages = [
    'src/app/page.tsx',
    'src/app/explore/page.tsx',
    'src/app/about/page.tsx',
    'src/app/privacy/page.tsx',
    'src/app/terms/page.tsx',
    'src/app/(auth)/login/page.tsx',
    'src/app/(auth)/signup/page.tsx',
    'src/app/(auth)/forgot-password/page.tsx',
    'src/app/(auth)/reset-password/page.tsx',
    'src/app/(auth)/onboarding/page.tsx',
    'src/app/(app)/home/page.tsx',
    'src/app/(app)/profile/[username]/page.tsx',
    'src/app/(app)/settings/page.tsx',
    'src/app/(app)/messages/page.tsx',
    'src/app/(app)/notifications/page.tsx',
    'src/app/(app)/friends/page.tsx',
    'src/app/(app)/groups/page.tsx',
    'src/app/(app)/groups/[id]/page.tsx',
    'src/app/(app)/stories/page.tsx',
    'src/app/(app)/saved/page.tsx',
    'src/app/(app)/marketplace/page.tsx',
    'src/app/(app)/events/page.tsx',
    'src/app/(app)/reels/page.tsx',
    'src/app/(app)/search/page.tsx',
    'src/app/(admin)/admin/page.tsx',
    'src/app/(admin)/admin/users/page.tsx',
    'src/app/(admin)/admin/posts/page.tsx',
    'src/app/(admin)/admin/reports/page.tsx',
    'src/app/(admin)/admin/groups/page.tsx',
    'src/app/(admin)/admin/settings/page.tsx',
    'src/app/(admin)/admin/analytics/page.tsx',
  ];

  for (const rel of expectedPages) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing route page: ${rel}`);
  }
});

test('.env.example contains placeholders only', () => {
  const envEx = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  assert.match(envEx, /NEXT_PUBLIC_SUPABASE_URL=/);
  assert.match(envEx, /NEXT_PUBLIC_SUPABASE_ANON_KEY=/);
  assert.match(envEx, /SUPABASE_SERVICE_ROLE_KEY=/);
  assert.ok(!envEx.includes('eyJ'), '.env.example must not contain real JWT keys');
});
