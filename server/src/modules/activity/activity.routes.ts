import { Router } from 'express';
import * as activityController from './activity.controller.js';

export const activityRouter = Router({ mergeParams: true });

activityRouter.get('/', activityController.list);
