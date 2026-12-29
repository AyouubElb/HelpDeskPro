import type { Request, Response } from 'express';
import { currentUser } from '../../middlewares/auth.js';
import { chartQuery } from './dashboard.schemas.js';
import * as dashboardService from './dashboard.service.js';

export async function stats(req: Request, res: Response) {
  res.json(await dashboardService.getStats(currentUser(req)));
}

export async function chart(req: Request, res: Response) {
  const { days } = chartQuery.parse(req.query);
  res.json(await dashboardService.getChart(currentUser(req), days));
}
