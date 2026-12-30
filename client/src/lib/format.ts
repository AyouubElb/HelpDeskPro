import type { Role, SlaStatus, TicketCategory, TicketPriority, TicketStatus } from '../types';

export const STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Ouvert',
  in_progress: 'En cours',
  resolved: 'Résolu',
  closed: 'Fermé',
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: 'Basse',
  medium: 'Moyenne',
  high: 'Haute',
};

export const CATEGORY_LABELS: Record<TicketCategory, string> = {
  hardware: 'Matériel',
  software: 'Logiciel',
  network: 'Réseau',
  account: 'Compte et accès',
  billing: 'Facturation',
  other: 'Autre',
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as TicketCategory[];

export const SLA_LABELS: Record<SlaStatus, string> = {
  on_track: 'Dans les délais',
  overdue: 'En retard',
  met: 'Respecté',
  breached: 'Dépassé',
};

export const ROLE_LABELS: Record<Role, string> = { admin: 'Admin', agent: 'Agent' };

// Shown as a hint in the ticket form; the API reads the real values from sla_policies.
export const SLA_HOURS: Record<TicketPriority, number> = { high: 4, medium: 24, low: 72 };

// Dates in the browser's time zone: 13/10/2026 and 16:30.
const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const longDateFormat = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const weekdayFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
const longDayFormat = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
const dayMonthFormat = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });

export const formatWeekday = (day: string) => weekdayFormat.format(new Date(day));
export const formatLongDay = (day: string) => longDayFormat.format(new Date(day));
export const formatDayMonth = (day: string) => dayMonthFormat.format(new Date(day));

export const formatDate = (iso: string) => dateFormat.format(new Date(iso));
export const formatDateTime = (iso: string) => `${formatDate(iso)} ${timeFormat.format(new Date(iso))}`;
export const formatDateAt = (iso: string) => `${formatDate(iso)} à ${timeFormat.format(new Date(iso))}`;

/** The time between now and a date, in either direction, rounded down: "1 j 4 h", "11 h", "35 min". */
export function formatDuration(iso: string): string {
  const minutes = Math.floor(Math.abs(Date.parse(iso) - Date.now()) / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return hours % 24 > 0 ? `${days} j ${hours % 24} h` : `${days} j`;
  if (hours > 0) return `${hours} h`;
  return `${Math.max(minutes, 1)} min`;
}

export function formatToday(): string {
  const today = longDateFormat.format(new Date());
  return today.charAt(0).toUpperCase() + today.slice(1);
}

export const phoneHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;
