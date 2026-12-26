import { Router } from 'express';
import { requireRole } from '../../middlewares/auth.js';
import * as customersController from './customers.controller.js';

export const customersRouter = Router();

customersRouter.get('/', customersController.list);
customersRouter.post('/', customersController.create);
customersRouter.get('/:id', customersController.get);
customersRouter.put('/:id', customersController.update);
customersRouter.delete('/:id', requireRole('admin'), customersController.remove);

export const companiesRouter = Router();

companiesRouter.get('/', customersController.listCompanies);
