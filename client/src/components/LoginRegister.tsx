import type { ReactNode } from 'react';
import { formatToday } from '../lib/format';
import { LateStamp, StatusStamp } from './TicketBadges';

const EXAMPLES: { title: string; people: string; stamp: ReactNode }[] = [
  {
    title: 'Impossible de se connecter au portail client',
    people: 'Pharmacie Al Amal, Youssef Amrani',
    stamp: <StatusStamp status="in_progress" />,
  },
  {
    title: 'Erreur 504 sur la page de paiement',
    people: 'Atlas Logistique, non assigné',
    stamp: <LateStamp />,
  },
  {
    title: "Changement d'adresse de livraison",
    people: 'Hamza Idrissi, Youssef Amrani',
    stamp: <StatusStamp status="open" />,
  },
  {
    title: 'Export CSV des commandes vide',
    people: 'Pharmacie Al Amal, Sara El Idrissi',
    stamp: <StatusStamp status="resolved" />,
  },
];

export default function LoginRegister() {
  return (
    <>
      <div aria-hidden="true" className="register">
        <p className="register-title">Registre du support</p>
        <p className="register-date">{formatToday()}</p>
        {EXAMPLES.map(({ title, people, stamp }) => (
          <div key={title} className="register-entry">
            <div className="min-w-0">
              <p className="truncate font-semibold">{title}</p>
              <p className="text-xs/8">{people}</p>
            </div>
            {stamp}
          </div>
        ))}
        <span className="register-stamp">Résolu</span>
      </div>
      <svg aria-hidden="true" viewBox="0 0 100 360" className="pen">
        <g className="stroke-ink" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M43 318 50 346 57 318Z" className="fill-card" />
          <rect x="39" y="150" width="22" height="168" className="fill-card" />
          <rect x="47" y="151" width="6" height="166" className="fill-main-text stroke-none" />
          <rect x="37" y="16" width="26" height="134" rx="4" className="fill-main-hover" />
          <rect x="58" y="28" width="8" height="90" rx="2" className="fill-main" />
        </g>
      </svg>
    </>
  );
}
