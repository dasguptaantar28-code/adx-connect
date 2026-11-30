export type AccountStatus = 'active' | 'suspended' | 'banned';
export type UserRole = 'user' | 'moderator' | 'admin' | 'super_admin';
export type PostVisibility = 'public' | 'friends' | 'private';
export type PostType = 'standard' | 'reel' | 'share';

export interface Profile {
  id: string;
  username: string;
  full_name: string;
  bio: string;
  avatar_url: string | null;
  cover_url: string | null;
  location: string | null;
  website: string | null;
  is_verified: boolean;
  is_private: boolean;
  account_status: AccountStatus;
  status_reason: string | null;
  followers_count: number;
  following_count: number;
  friends_count: number;
  posts_count: number;
  onboarding_completed: boolean;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  user_id: string;
  theme: 'dark' | 'light' | 'system';
  email_notifications: boolean;
  push_notifications: boolean;
  notify_likes: boolean;
  notify_comments: boolean;
  notify_follows: boolean;
  notify_friend_requests: boolean;
  notify_messages: boolean;
  notify_groups: boolean;
  notify_mentions: boolean;
  notify_announcements: boolean;
  allow_messages_from: 'everyone' | 'friends' | 'none';
  show_online_status: boolean;
  profile_visibility: 'public' | 'friends' | 'private';
  ai_suggestions_enabled: boolean;
  updated_at: string;
}

export interface PostMedia {
  id: string;
  post_id: string;
  media_url: string;
  storage_path: string | null;
  media_type: 'image' | 'video';
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  sort_order: number;
}

export interface Post {
  id: string;
  author_id: string;
  content: string;
  visibility: PostVisibility;
  post_type: PostType;
  shared_post_id: string | null;
  location: string | null;
  link_url: string | null;
  link_title: string | null;
  link_description: string | null;
  link_image: string | null;
  hashtags: string[];
  mentions: string[];
  likes_count: number;
  comments_count: number;
  shares_count: number;
  views_count: number;
  is_hidden: boolean;
  is_flagged: boolean;
  created_at: string;
  updated_at: string;
  author?: Profile;
  media?: PostMedia[];
  shared_post?: Post | null;
  liked_by_me?: boolean;
  saved_by_me?: boolean;
}

export interface Comment {
  id: string;
  post_id: string;
  author_id: string;
  parent_id: string | null;
  content: string;
  likes_count: number;
  replies_count: number;
  is_hidden: boolean;
  created_at: string;
  author?: Profile;
  liked_by_me?: boolean;
  replies?: Comment[];
}

export interface Story {
  id: string;
  author_id: string;
  media_url: string;
  storage_path: string | null;
  media_type: 'image' | 'video';
  caption: string | null;
  views_count: number;
  expires_at: string;
  created_at: string;
  author?: Profile;
  viewed_by_me?: boolean;
}

export interface Conversation {
  id: string;
  is_group: boolean;
  title: string | null;
  avatar_url: string | null;
  created_by: string | null;
  last_message_at: string;
  last_message_preview: string | null;
  members?: Array<{
    user_id: string;
    role: 'admin' | 'member';
    last_read_at: string;
    profile?: Profile;
  }>;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  attachment_url: string | null;
  attachment_path: string | null;
  attachment_type: 'image' | 'file' | 'audio' | 'video' | null;
  attachment_name: string | null;
  attachment_size: number | null;
  is_deleted: boolean;
  created_at: string;
  sender?: Profile;
}

export interface Notification {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  type:
    | 'like'
    | 'comment'
    | 'reply'
    | 'friend_request'
    | 'friend_accept'
    | 'follow'
    | 'message'
    | 'group_invite'
    | 'mention'
    | 'announcement';
  entity_type: string | null;
  entity_id: string | null;
  title: string | null;
  body: string | null;
  link_url: string | null;
  is_read: boolean;
  created_at: string;
  actor?: Profile | null;
}

export interface Group {
  id: string;
  name: string;
  slug: string;
  description: string;
  cover_url: string | null;
  avatar_url: string | null;
  privacy: 'public' | 'private';
  category: string;
  created_by: string;
  members_count: number;
  posts_count: number;
  created_at: string;
  my_membership?: {
    role: 'owner' | 'moderator' | 'member';
    status: 'active' | 'pending' | 'banned';
  } | null;
}

export interface MarketplaceListing {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  category: string;
  condition: 'new' | 'like_new' | 'good' | 'fair';
  location: string;
  images: string[];
  status: 'active' | 'sold' | 'removed';
  created_at: string;
  seller?: Profile;
}

export interface SocialEvent {
  id: string;
  creator_id: string;
  title: string;
  description: string;
  cover_url: string | null;
  event_type: 'in_person' | 'online' | 'hybrid';
  location: string | null;
  online_url: string | null;
  starts_at: string;
  ends_at: string | null;
  category: string;
  going_count: number;
  interested_count: number;
  created_at: string;
  creator?: Profile;
  my_rsvp?: 'going' | 'interested' | null;
}

export interface Report {
  id: string;
  reporter_id: string;
  target_type: 'user' | 'post' | 'comment' | 'group' | 'listing' | 'message';
  target_id: string;
  reason: string;
  details: string | null;
  ai_priority: 'low' | 'normal' | 'high' | 'critical';
  ai_notes: string | null;
  status: 'pending' | 'reviewing' | 'resolved' | 'dismissed';
  reviewed_by: string | null;
  resolution_notes: string | null;
  created_at: string;
  reporter?: Profile;
}

export interface AdminAnnouncement {
  id: string;
  author_id: string | null;
  title: string;
  content: string;
  severity: 'info' | 'update' | 'warning' | 'critical';
  is_active: boolean;
  created_at: string;
}
