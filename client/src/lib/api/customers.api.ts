import { api } from './client';
import type { Customer, CustomerPage, CustomerParams } from '../../types';
import type { CustomerInput } from '../schemas/customer.schema';

export const customersApi = {
  list: async (params: CustomerParams): Promise<CustomerPage> => {
    const { data } = await api.get<CustomerPage>('/customers', { params });
    return data;
  },

  get: async (id: string): Promise<Customer> => {
    const { data } = await api.get<Customer>(`/customers/${id}`);
    return data;
  },

  create: async (body: CustomerInput): Promise<Customer> => {
    const { data } = await api.post<Customer>('/customers', body);
    return data;
  },

  update: async (id: string, body: CustomerInput): Promise<Customer> => {
    const { data } = await api.put<Customer>(`/customers/${id}`, body);
    return data;
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/customers/${id}`);
  },
};
