import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { companiesApi } from '../api/companies.api';
import { customersApi } from '../api/customers.api';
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

export function useCustomerSearch(search: string) {
  const params: CustomerParams = { search, pageSize: 8 };
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: () => customersApi.list(params),
    enabled: search !== '',
    placeholderData: keepPreviousData,
  });
}

export function useCompanySuggestions(search: string) {
  return useQuery({
    queryKey: companyKeys.search(search),
    queryFn: () => companiesApi.search(search),
    enabled: search !== '',
    placeholderData: keepPreviousData,
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: customersApi.create,
    meta: { inlineError: true },
    onSuccess: (customer) => {
      queryClient.setQueryData(customerKeys.detail(customer.id), customer);
      void queryClient.invalidateQueries({ queryKey: customerKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: companyKeys.all });
      toast.success('Client créé.');
    },
  });
}
