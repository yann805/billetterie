import { Router } from 'express';
import * as ctrl from './media.controller.js';

export const mediaRouter = Router({ mergeParams: true });

mediaRouter.post('/', ctrl.upload.single('file'), ctrl.uploadMedia);
mediaRouter.delete('/:id', ctrl.deleteMedia);

export default mediaRouter;
