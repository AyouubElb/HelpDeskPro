import type { Activity, ActivityChange } from '../types';
import { CATEGORY_LABELS, PRIORITY_LABELS, STATUS_LABELS, formatDateTime } from './format';

export const FIELD_LABELS: Record<ActivityChange['field'], string> = {
  title: 'Titre',
  description: 'Description',
  requester: 'Demandeur',
  category: 'Catégorie',
  priority: 'Priorité',
  dueAt: 'Échéance',
  assignedTo: 'Agent',
  status: 'Statut',
};

/** The old and new values as shown on screen. */
export function changeTexts(change: ActivityChange): [string, string] {
  switch (change.field) {
    case 'title':
    case 'description':
      return [change.from, change.to];
    case 'category':
      return [CATEGORY_LABELS[change.from], CATEGORY_LABELS[change.to]];
    case 'priority':
      return [PRIORITY_LABELS[change.from], PRIORITY_LABELS[change.to]];
    case 'status':
      return [STATUS_LABELS[change.from], STATUS_LABELS[change.to]];
    case 'dueAt':
      return [formatDateTime(change.from), formatDateTime(change.to)];
    case 'requester':
    case 'assignedTo':
      return [change.from?.name ?? 'Non assigné', change.to?.name ?? 'Non assigné'];
  }
}

export function activitySentence({ type, changes }: Activity): string {
  if (type === 'created') return 'a créé le ticket';
  if (type === 'updated') return 'a modifié le ticket';
  if (type === 'assigned') {
    const toAgent = changes.some((change) => change.field === 'assignedTo' && change.to);
    return toAgent ? 'a assigné le ticket' : 'a retiré l’agent';
  }
  const status = changes.find((change) => change.field === 'status');
  if (status?.to === 'in_progress') {
    return status.from === 'resolved' ? 'a rouvert le ticket' : 'a passé le ticket en cours';
  }
  return status?.to === 'resolved' ? 'a marqué le ticket résolu' : 'a fermé le ticket';
}
