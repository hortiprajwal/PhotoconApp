import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserModel } from '../models/user.model';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import { SigninInput, SignupInput } from '../schemas/user.schema';

function issueToken(userId: string, email: string) {
  return jwt.sign({ id: userId, email }, env.JWT_SECRET, { expiresIn: '1h' });
}

export async function signup(input: SignupInput) {
  const existing = await UserModel.findOne({ email: input.email });

  if (existing) {
    throw new AppError('User already exists', 400, 'USER_EXISTS');
  }

  const hashedPassword = await bcrypt.hash(input.password, 12);
  const user = await UserModel.create({
    email: input.email,
    password: hashedPassword,
    name: `${input.firstName} ${input.lastName}`,
  });

  return { user, token: issueToken(user.id, user.email) };
}

export async function signin(input: SigninInput) {
  const user = await UserModel.findOne({ email: input.email });

  if (!user || !user.password) {
    throw new AppError("User doesn't exist", 404, 'USER_NOT_FOUND');
  }

  const isPasswordCorrect = await bcrypt.compare(input.password, user.password);

  if (!isPasswordCorrect) {
    throw new AppError('Invalid credentials', 400, 'INVALID_CREDENTIALS');
  }

  return { user, token: issueToken(user.id, user.email) };
}
