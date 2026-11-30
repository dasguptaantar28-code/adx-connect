# ADX Connect — Connect • Share • Grow

**The Next Generation of Global Social Networking.**

ADX Connect is a full-stack social media platform built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Supabase (Auth, PostgreSQL, Realtime, Storage, Row Level Security)**, and a **modular server-side AI layer**.

---

## Implemented Architecture & Features

### Public & Authentication Routes
- `/` — Branded landing page with official ADX Connect logo & platform preview
- `/explore` — Public content discovery, trending hashtags, and public communities
- `/about`, `/privacy`, `/terms` — Platform information and legal pages
- `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/onboarding`, `/auth/callback` — Supabase email/password auth, email verification, password recovery, Google OAuth support, and profile onboarding

### Authenticated Social Platform
- `/home` — Smart Social Feed (`For You`, `Following`, `Trending`, `Latest`), rich post composer (multi-image, video, link previews, location, hashtags, `@mentions`), likes, nested comments/replies, share, save, edit/delete, hide, report
- `/profile/[username]` — Cover & avatar uploads, bio/location/website, follow/unfollow, friend requests, direct messaging, share, block, report, privacy toggle
- `/stories` — 24-hour expiring image/video stories, viewer, view counts, emoji reactions, replies
- `/reels` — Vertical short-video feed with upload, likes, comments, saves, shares
- `/messages` — Real-time 1:1 & group Messenger (Supabase Realtime messages, online presence, typing indicators, private `messages` bucket signed URLs, sender message deletion)
- `/notifications` — Real-time activity feed, read/unread filters, mark all read
- `/friends` — Friend requests (accept/reject/cancel), friends list, followers/following, suggested connections
- `/groups` & `/groups/[id]` — Public & private communities, join requests, member/moderator roles, group posts & announcements, comments
- `/saved` — Bookmarked posts
- `/marketplace` — Community listings, category/search filters, seller contact via Messenger (no on-platform payments)
- `/events` — In-person, online, and hybrid events with Going / Interested RSVPs
- `/search` — Global search across users, posts, hashtags, groups, reels, marketplace, and events
- `/settings` — Dark/Light theme, privacy controls, notification preferences, password update, and account deletion

### AI Experience (`src/lib/ai/service.ts` + `/api/ai`)
- Modular server-side AI service supporting `openai`, `gemini`, and `anthropic` via `AI_PROVIDER` and `AI_API_KEY`
- Interactive **ADX AI Studio** (post ideas, captions, hashtags, rewrite, community discovery, post summarization, and human-reviewed moderation triage)
- Honest fallback state when AI credentials are not configured; API keys are never exposed to the client

### Secure Admin Dashboard (`/admin/*`)
- Protected server-side (`requireAdminSession`) and via database `user_roles` + RLS (`is_admin()`, `is_moderator_or_admin()`)
- `/admin`, `/admin/users`, `/admin/posts`, `/admin/reports`, `/admin/groups`, `/admin/settings`, `/admin/analytics`

---

## Setup Guide

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:
```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Optional Server-side AI Provider (openai | gemini | anthropic)
AI_PROVIDER=
AI_API_KEY=
AI_MODEL=
```

### 3. Run Supabase Database Migrations
Run these SQL files in order in the **Supabase SQL Editor** (or via Supabase CLI):
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_and_functions.sql`
3. `supabase/migrations/0003_storage_buckets.sql`

### 4. Configure Supabase Auth & OAuth
- In **Supabase Dashboard → Authentication → URL Configuration**, add:
  - Site URL: `http://localhost:3000` (and your production Vercel domain)
  - Redirect URLs: `http://localhost:3000/auth/callback` and `https://your-domain.vercel.app/auth/callback`
- (Optional) Enable **Google OAuth** under **Authentication → Providers → Google**.

### 5. Grant First Admin Role (Securely via SQL)
Public signups always receive the `'user'` role. To promote your account to `super_admin`, run in the Supabase SQL Editor:
```sql
update public.user_roles
set role = 'super_admin'
where user_id = 'YOUR-AUTH-USER-UUID';
```

### 6. Run Locally & Verify
```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
```

---

## Deployment (GitHub + Vercel)
1. Push this repository to GitHub (`adx-connect`).
2. Import the repository into **Vercel**.
3. Add `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (and optional `AI_*` vars) in Vercel Project Environment Variables.
4. Deploy and update your Supabase Auth Redirect URLs to your Vercel production domain.
