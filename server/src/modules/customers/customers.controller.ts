import type { Request, Response } from 'express';
import { customerSchema, listCompaniesQuery, listCustomersQuery } from './customers.schemas.js';
import * as customersService from './customers.service.js';

export async function list(req: Request, res: Response) {
  res.json(await customersService.listCustomers(listCustomersQuery.parse(req.query)));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await customersService.createCustomer(customerSchema.parse(req.body)));
}

export async function listCompanies(req: Request, res: Response) {
  res.json({ data: await customersService.listCompanies(listCompaniesQuery.parse(req.query)) });
}
