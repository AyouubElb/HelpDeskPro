import type { Request, Response } from 'express';
import { ticketIdParams } from '../tickets/tickets.schemas.js';
import { listActivityQuery } from './activity.schemas.js';
import * as activityService from './activity.service.js';

export async function list(req: Request, res: Response) {
  const { id } = ticketIdParams.parse(req.params);
  res.json(await activityService.listActivity(id, listActivityQuery.parse(req.query)));
}
