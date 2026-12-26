import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { companiesApi } from '../api/companies.api';
import { customersApi } from '../api/customers.api';
import { companyKeys, customerKeys } from './customerKeys';
import { ticketKeys } from './useTickets';
import type { CustomerParams } from '../../types';
import type { CustomerInput } from '../schemas/customer.schema';

export function useCustomer(id: string) {
  return useQuery({ queryKey: customerKeys.detail(id), queryFn: () => customersApi.get(id) });
}

export function useCustomers(params: CustomerParams) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: () => customersApi.list(params),
    placeholderData: keepPreviousData,
  });
}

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

export function useUpdateCustomer(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CustomerInput) => customersApi.update(id, body),
    meta: { inlineError: true },
    onSuccess: (customer) => {
      queryClient.setQueryData(customerKeys.detail(customer.id), customer);
      void queryClient.invalidateQueries({ queryKey: customerKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: companyKeys.all });
      void queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      toast.success('Client modifié.');
    },
  });
}

export function useDeleteCustomer(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => customersApi.remove(id),
    meta: { inlineError: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: customerKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: companyKeys.all });
      toast.success('Client supprimé.');
    },
    onError: () => queryClient.invalidateQueries({ queryKey: customerKeys.detail(id) }),
  });
}
