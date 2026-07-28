import mongoose from 'mongoose';
import { PostModel } from '../models/post.model';
import { AppError } from '../errors/AppError';
import { uploadImage } from './storage.service';
import { CreatePostInput, UpdatePostInput } from '../schemas/post.schema';

const PAGE_LIMIT = 9;

function assertValidId(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`No post with id: ${id}`, 404, 'INVALID_ID');
  }
}

export async function getPosts(page: number) {
  const startIndex = (page - 1) * PAGE_LIMIT;
  const total = await PostModel.countDocuments({});
  const posts = await PostModel.find().sort({ _id: -1 }).limit(PAGE_LIMIT).skip(startIndex);

  return { data: posts, currentPage: page, numberOfPages: Math.ceil(total / PAGE_LIMIT) };
}

export async function searchPosts(searchQuery: string, tags: string[]) {
  const conditions: Record<string, unknown>[] = [];

  if (searchQuery) {
    conditions.push({ title: new RegExp(searchQuery, 'i') });
  }

  if (tags.length > 0) {
    conditions.push({ tags: { $in: tags } });
  }

  if (conditions.length === 0) {
    return PostModel.find();
  }

  return PostModel.find({ $or: conditions });
}

export async function getPostsByCreator(name: string) {
  return PostModel.find({ name });
}

export async function getPost(id: string) {
  assertValidId(id);
  const post = await PostModel.findById(id);

  if (!post) {
    throw new AppError(`No post with id: ${id}`, 404, 'POST_NOT_FOUND');
  }

  return post;
}

export async function createPost(input: CreatePostInput, creator: string) {
  const selectedFile = await uploadImage(input.image);

  return PostModel.create({
    title: input.title,
    message: input.message,
    name: input.name,
    tags: input.tags,
    creator,
    selectedFile,
  });
}

export async function updatePost(id: string, input: UpdatePostInput, creator: string) {
  assertValidId(id);

  const updated = await PostModel.findByIdAndUpdate(
    id,
    { title: input.title, message: input.message, tags: input.tags, creator },
    { new: true }
  );

  if (!updated) {
    throw new AppError(`No post with id: ${id}`, 404, 'POST_NOT_FOUND');
  }

  return updated;
}

export async function deletePost(id: string) {
  assertValidId(id);

  const deleted = await PostModel.findByIdAndDelete(id);

  if (!deleted) {
    throw new AppError(`No post with id: ${id}`, 404, 'POST_NOT_FOUND');
  }
}

export async function toggleLike(id: string, userId: string) {
  const post = await getPost(id);
  const alreadyLiked = post.likes.includes(userId);

  post.likes = alreadyLiked ? post.likes.filter((likeId) => likeId !== userId) : [...post.likes, userId];

  return PostModel.findByIdAndUpdate(id, { likes: post.likes }, { new: true });
}

export async function addComment(id: string, value: string) {
  const post = await getPost(id);
  post.comments.push(value);

  return PostModel.findByIdAndUpdate(id, { comments: post.comments }, { new: true });
}
