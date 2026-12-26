import { Router } from 'express';
import * as customersController from './customers.controller.js';

export const customersRouter = Router();

customersRouter.get('/', customersController.list);
customersRouter.post('/', customersController.create);

export const companiesRouter = Router();

companiesRouter.get('/', customersController.listCompanies);
