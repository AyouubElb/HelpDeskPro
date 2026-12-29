export type Role = 'admin' | 'agent';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high';
export type TicketCategory = 'hardware' | 'software' | 'network' | 'account' | 'billing' | 'other';
export type SlaStatus = 'on_track' | 'overdue' | 'met' | 'breached';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface UserRef {
  id: string;
  name: string;
}

export interface CompanyRef {
  id: string;
  name: string;
}

export interface Requester {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: CompanyRef | null;
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  category: TicketCategory;
  status: TicketStatus;
  priority: TicketPriority;
  dueAt: string;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  requester: Requester;
  createdBy: UserRef;
  assignedTo: UserRef | null;
  slaStatus: SlaStatus;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface TicketPage {
  data: Ticket[];
  meta: PageMeta;
}

export interface TicketParams {
  status?: TicketStatus;
  category?: TicketCategory;
  priority?: TicketPriority;
  assignedTo?: string;
  requester?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface Customer extends Requester {
  ticketCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPage {
  data: Customer[];
  meta: PageMeta;
}

export interface CustomerParams {
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface Comment {
  id: string;
  message: string;
  createdAt: string;
  author: UserRef & { role: Role };
}

export type ActivityType = 'created' | 'updated' | 'status_changed' | 'assigned';

export type ActivityChange =
  | { field: 'title' | 'description' | 'dueAt'; from: string; to: string }
  | { field: 'category'; from: TicketCategory; to: TicketCategory }
  | { field: 'priority'; from: TicketPriority; to: TicketPriority }
  | { field: 'status'; from: TicketStatus; to: TicketStatus }
  | { field: 'assignedTo'; from: UserRef | null; to: UserRef | null }
  | { field: 'requester'; from: UserRef; to: UserRef };

export interface Activity {
  id: string;
  type: ActivityType;
  changes: ActivityChange[];
  createdAt: string;
  author: UserRef & { role: Role };
}

export interface ActivityPage {
  data: Activity[];
  meta: PageMeta;
}

export interface ActivityParams {
  page?: number;
  pageSize?: number;
}

export type UrgentTicket = Pick<Ticket, 'id' | 'title' | 'status' | 'priority' | 'dueAt' | 'slaStatus' | 'assignedTo'>;

export interface AgentWorkload extends UserRef {
  active: number;
  overdue: number;
}

export interface DashboardStats {
  open: number;
  inProgress: number;
  overdue: number;
  urgent: UrgentTicket[];
  team?: { unassigned: number; workload: AgentWorkload[] };
}

export type ChartPeriod = 7 | 30;

export interface ChartDay {
  date: string;
  created: number;
  onTime: number;
  late: number;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: { field: string; message: string }[];
    requestId?: string;
  };
}
