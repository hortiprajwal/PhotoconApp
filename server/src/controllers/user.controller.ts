import { Response } from 'express';
import { Request } from 'express';
import { catchAsync } from '../utils/catchAsync';
import * as userService from '../services/user.service';

export const postSignup = catchAsync(async (req: Request, res: Response) => {
  const { user, token } = await userService.signup(req.body);
  res.status(201).json({ result: user, token });
});

export const postSignin = catchAsync(async (req: Request, res: Response) => {
  const { user, token } = await userService.signin(req.body);
  res.status(200).json({ result: user, token });
});
