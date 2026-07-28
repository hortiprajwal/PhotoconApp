import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string;
  googleId?: string;
}

const userSchema = new Schema<IUser>({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String },
  googleId: { type: String },
});

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete (ret as { __v?: number }).__v;
    return ret;
  },
});

export const UserModel = mongoose.model<IUser>('User', userSchema);
