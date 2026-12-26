import { api } from './client';
import type { Customer, CustomerPage, CustomerParams } from '../../types';
import type { CustomerInput } from '../schemas/customer.schema';

export const customersApi = {
  list: async (params: CustomerParams): Promise<CustomerPage> => {
    const { data } = await api.get<CustomerPage>('/customers', { params });
    return data;
  },

  create: async (body: CustomerInput): Promise<Customer> => {
    const { data } = await api.post<Customer>('/customers', body);
    return data;
  },
};
