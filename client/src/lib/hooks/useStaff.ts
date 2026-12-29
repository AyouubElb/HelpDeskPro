import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { staffApi } from '../api/staff.api';
import type { ChartPeriod } from '../../types';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  stats: () => [...dashboardKeys.all, 'stats'] as const,
  chart: (days: ChartPeriod) => [...dashboardKeys.all, 'chart', days] as const,
};

export function useAgents() {
  // Staff accounts come from the seed only: they never change while the app is open.
  return useQuery({ queryKey: ['users', 'agents'], queryFn: staffApi.agents, staleTime: Infinity });
}

export function useDashboardStats() {
  return useQuery({ queryKey: dashboardKeys.stats(), queryFn: staffApi.stats });
}

export function useDashboardChart(days: ChartPeriod) {
  return useQuery({
    queryKey: dashboardKeys.chart(days),
    queryFn: () => staffApi.chart(days),
    placeholderData: keepPreviousData,
  });
}
