import { api } from './client';
import type { CompanyRef } from '../../types';

export const companiesApi = {
  search: async (search: string): Promise<CompanyRef[]> => {
    const { data } = await api.get<{ data: CompanyRef[] }>('/companies', { params: { search } });
    return data.data;
  },
};
