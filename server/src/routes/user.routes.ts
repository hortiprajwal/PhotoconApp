import { Router } from 'express';
import { postSignin, postSignup } from '../controllers/user.controller';
import { validateBody } from '../middleware/validate';
import { signinSchema, signupSchema } from '../schemas/user.schema';

const router = Router();

router.post('/signup', validateBody(signupSchema), postSignup);
router.post('/signin', validateBody(signinSchema), postSignin);

export default router;
