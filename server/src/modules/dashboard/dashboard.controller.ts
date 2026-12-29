import type { Request, Response } from 'express';
import { currentUser } from '../../middlewares/auth.js';
import * as dashboardService from './dashboard.service.js';

export async function stats(req: Request, res: Response) {
  res.json(await dashboardService.getStats(currentUser(req)));
}
