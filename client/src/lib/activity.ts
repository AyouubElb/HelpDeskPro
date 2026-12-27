import type { Activity } from '../types';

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
