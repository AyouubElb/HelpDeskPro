import type { CustomerParams } from '../../types';

export const customerKeys = {
  all: ['customers'] as const,
  lists: () => [...customerKeys.all, 'list'] as const,
  list: (params: CustomerParams) => [...customerKeys.lists(), params] as const,
  detail: (id: string) => [...customerKeys.all, 'detail', id] as const,
};

export const companyKeys = {
  all: ['companies'] as const,
  search: (search: string) => [...companyKeys.all, search] as const,
};
