import mongoose, { Document, Schema } from 'mongoose';

export interface IPost extends Document {
  title: string;
  message: string;
  name?: string;
  creator: string;
  tags: string[];
  selectedFile: string;
  likes: string[];
  comments: string[];
  createdAt: Date;
}

const postSchema = new Schema<IPost>({
  title: { type: String, required: true },
  message: { type: String, required: true },
  name: String,
  creator: { type: String, required: true },
  tags: { type: [String], default: [] },
  selectedFile: { type: String, required: true },
  likes: { type: [String], default: [] },
  comments: { type: [String], default: [] },
  createdAt: { type: Date, default: () => new Date() },
});

export const PostModel = mongoose.model<IPost>('PostMessage', postSchema);
