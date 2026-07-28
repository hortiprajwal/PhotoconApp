import { Router } from 'express';
import { auth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createPostSchema, updatePostSchema, commentSchema } from '../schemas/post.schema';
import * as postController from '../controllers/post.controller';

const router = Router();

router.get('/creator', postController.getPostsByCreator);
router.get('/search', postController.getPostsBySearch);
router.get('/', postController.getPosts);
router.get('/:id', postController.getPost);

router.post('/', auth, validateBody(createPostSchema), postController.createPost);
router.patch('/:id', auth, validateBody(updatePostSchema), postController.updatePost);
router.delete('/:id', auth, postController.deletePost);
router.patch('/:id/likePost', auth, postController.likePost);
router.post('/:id/commentPost', validateBody(commentSchema), postController.commentPost);

export default router;
