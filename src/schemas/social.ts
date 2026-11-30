import { z } from 'zod';

export const createPostSchema = z.object({
  content: z.string().max(5000, 'Post content is too long'),
  visibility: z.enum(['public', 'friends', 'private']).default('public'),
  post_type: z.enum(['standard', 'reel', 'share']).default('standard'),
  location: z.string().max(120).optional().nullable(),
  link_url: z.string().max(500).optional().nullable(),
});

export const createCommentSchema = z.object({
  post_id: z.string().uuid(),
  parent_id: z.string().uuid().optional().nullable(),
  content: z.string().min(1, 'Comment cannot be empty').max(1500),
});

export const createGroupSchema = z.object({
  name: z.string().min(3, 'Group name must be at least 3 characters').max(80),
  description: z.string().min(10, 'Add a brief description').max(1000),
  privacy: z.enum(['public', 'private']).default('public'),
  category: z.string().min(2).max(40).default('General'),
});

export const createListingSchema = z.object({
  title: z.string().min(3).max(100),
  description: z.string().min(10).max(2000),
  price: z.coerce.number().min(0).max(10000000),
  category: z.string().min(2).max(50),
  condition: z.enum(['new', 'like_new', 'good', 'fair']).default('good'),
  location: z.string().min(2).max(100),
});

export const createEventSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(2500),
  event_type: z.enum(['in_person', 'online', 'hybrid']).default('in_person'),
  location: z.string().max(200).optional().nullable(),
  online_url: z.string().max(400).optional().nullable(),
  starts_at: z.string().min(1, 'Start date and time are required'),
  ends_at: z.string().optional().nullable(),
  category: z.string().min(2).max(50).default('Community'),
});

export const createReportSchema = z.object({
  target_type: z.enum(['user', 'post', 'comment', 'group', 'listing', 'message']),
  target_id: z.string().uuid(),
  reason: z.string().min(3).max(120),
  details: z.string().max(1000).optional().nullable(),
});
