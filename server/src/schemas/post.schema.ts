import { z } from 'zod';

export const createPostSchema = z.object({
  title: z.string().min(1),
  message: z.string().min(1),
  name: z.string().optional(),
  tags: z.array(z.string()).default([]),
  image: z.string().min(1, 'image is required'),
});

export const updatePostSchema = z.object({
  title: z.string().min(1),
  message: z.string().min(1),
  tags: z.array(z.string()).default([]),
});

export const commentSchema = z.object({
  value: z.string().min(1),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
export type CommentInput = z.infer<typeof commentSchema>;
