import { Response } from 'express';
import { catchAsync } from '../utils/catchAsync';
import { AuthenticatedRequest } from '../middleware/auth';
import * as postService from '../services/post.service';
import { AppError } from '../errors/AppError';

export const getPosts = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  const page = Number(req.query.page) || 1;
  res.status(200).json(await postService.getPosts(page));
});

export const getPostsBySearch = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  const searchQuery = String(req.query.searchQuery ?? '');
  const tags = String(req.query.tags ?? '').split(',').filter(Boolean);
  res.status(200).json({ data: await postService.searchPosts(searchQuery, tags) });
});

export const getPostsByCreator = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  const name = String(req.query.name ?? '');
  res.status(200).json({ data: await postService.getPostsByCreator(name) });
});

export const getPost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json(await postService.getPost(req.params.id));
});

export const createPost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.userId) throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  res.status(201).json(await postService.createPost(req.body, req.userId));
});

export const updatePost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.userId) throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  res.status(200).json(await postService.updatePost(req.params.id, req.body, req.userId));
});

export const deletePost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  await postService.deletePost(req.params.id);
  res.status(200).json({ message: 'Post deleted successfully.' });
});

export const likePost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.userId) throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  res.status(200).json(await postService.toggleLike(req.params.id, req.userId));
});

export const commentPost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json(await postService.addComment(req.params.id, req.body.value));
});
