import type { Post } from '@/types/database';

/**
 * Transparent deterministic feed ranking using recency, followed accounts, and engagement.
 */
export function rankPostsForYou(posts: Post[], followedAuthorIds: Set<string>): Post[] {
  const now = Date.now();
  return [...posts].sort((a, b) => {
    const scorePost = (p: Post) => {
      const hoursOld = Math.max(0, (now - new Date(p.created_at).getTime()) / 3_600_000);
      const engagement = p.likes_count * 2 + p.comments_count * 3 + p.shares_count * 4;
      const followBoost = followedAuthorIds.has(p.author_id) ? 10 : 0;
      return (engagement + followBoost + 1) / Math.pow(hoursOld + 2, 1.35);
    };
    return scorePost(b) - scorePost(a);
  });
}
