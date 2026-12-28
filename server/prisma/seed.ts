import { isDeepStrictEqual } from 'node:util';
import type { ActivityType, TicketCategory, TicketPriority, TicketStatus } from '../src/generated/prisma/client.js';
import { prisma } from '../src/lib/prisma.js';
import type { ActivityChange } from '../src/modules/activity/activity.service.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { computeDueAt } from '../src/modules/tickets/sla.js';

const SLA_HOURS: Record<TicketPriority, number> = { high: 4, medium: 24, low: 72 };

// Dates are relative to now, so SLA states (overdue, met, breached) stay meaningful whenever the seed runs.
const HOUR_MS = 60 * 60 * 1000;
const seededAt = Date.now();
const hoursAgo = (hours: number) => new Date(seededAt - hours * HOUR_MS);

type Agent = 'youssef' | 'sara';
type Staff = 'admin' | Agent;

const STAFF_NAMES: Record<Staff, string> = {
  admin: 'Nadia Benali',
  youssef: 'Youssef Amrani',
  sara: 'Sara El Idrissi',
};

const COMPANIES = ['Atlas Logistique', 'Riad Immobilier', 'Pharmacie Al Amal'] as const;
type CompanyName = (typeof COMPANIES)[number];

type CustomerKey = 'karim' | 'leila' | 'omar' | 'salma' | 'mehdi' | 'nawal' | 'hamza';

interface SeedCustomer {
  name: string;
  email?: string;
  phone?: string;
  company?: CompanyName;
}

const customers: Record<CustomerKey, SeedCustomer> = {
  karim: {
    name: 'Karim Tazi',
    email: 'karim.tazi@atlas-logistique.example',
    phone: '+212 6 61 23 45 67',
    company: 'Atlas Logistique',
  },
  leila: { name: 'Leila Berrada', email: 'leila.berrada@atlas-logistique.example', company: 'Atlas Logistique' },
  omar: {
    name: 'Omar Chraibi',
    email: 'omar.chraibi@riad-immobilier.example',
    phone: '0522-48-31-90',
    company: 'Riad Immobilier',
  },
  salma: { name: 'Salma Ouazzani', phone: '06.12.34.56.78', company: 'Pharmacie Al Amal' },
  mehdi: {
    name: 'Mehdi Alaoui',
    email: 'mehdi.alaoui@pharmacie-alamal.example',
    phone: '+212 5 37 70 11 22',
    company: 'Pharmacie Al Amal',
  },
  nawal: { name: 'Nawal Fassi', email: 'nawal.fassi@pharmacie-alamal.example', company: 'Pharmacie Al Amal' },
  hamza: { name: 'Hamza Idrissi', email: 'hamza.idrissi@mail.example', phone: '0661 98 76 54' },
};

interface TicketFields {
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  requester: CustomerKey;
}

type TicketEvent = { assignedTo: Agent } | { status: Exclude<TicketStatus, 'open'> } | Partial<TicketFields>;

// The fields are those at creation: the history, oldest first, leads to the ticket's current state.
interface SeedTicket extends TicketFields {
  createdBy: Staff;
  createdHoursAgo: number;
  history: [author: Staff, hoursAgo: number, event: TicketEvent][];
  comments: [author: Staff, hoursAgo: number, message: string][];
}

const tickets: SeedTicket[] = [
  {
    title: 'Erreur 504 sur la page de paiement',
    description:
      'Le client Atlas Logistique signale que la page de paiement renvoie « ERR504 Gateway Timeout » depuis ce matin. Plusieurs commandes sont bloquées.',
    category: 'software',
    priority: 'high',
    requester: 'karim',
    createdBy: 'admin',
    createdHoursAgo: 2,
    history: [],
    comments: [['admin', 1.5, 'Le client confirme que tous ses utilisateurs sont touchés.']],
  },
  {
    title: 'Factures introuvables',
    description:
      "Le client Riad Immobilier ne voit plus ses factures de septembre dans l'onglet Facturation. Les factures d'août s'affichent correctement.",
    category: 'billing',
    priority: 'medium',
    requester: 'omar',
    createdBy: 'sara',
    createdHoursAgo: 30,
    history: [['sara', 29.5, { title: "Factures de septembre introuvables dans l'espace client" }]],
    comments: [
      ['sara', 29, "Le client a envoyé une capture d'écran de l'onglet Facturation vide."],
      ['admin', 20, 'À répartir en priorité demain matin.'],
    ],
  },
  {
    title: "Changement d'adresse de livraison",
    description:
      'Le client souhaite modifier l’adresse de livraison par défaut de son compte : nouveau local à Rabat, quartier Agdal.',
    category: 'other',
    priority: 'low',
    requester: 'hamza',
    createdBy: 'admin',
    createdHoursAgo: 10,
    history: [['admin', 9.5, { assignedTo: 'youssef' }]],
    comments: [['admin', 9, 'La nouvelle adresse a été transmise par e-mail par le client.']],
  },
  {
    title: 'Impossible de se connecter au portail client',
    description:
      'Depuis la mise à jour d’hier soir, les utilisateurs de Pharmacie Al Amal reçoivent « Identifiants invalides » alors que leurs mots de passe sont corrects.',
    category: 'account',
    priority: 'medium',
    requester: 'mehdi',
    createdBy: 'youssef',
    createdHoursAgo: 6,
    history: [
      ['admin', 5.8, { assignedTo: 'youssef' }],
      ['youssef', 5.5, { status: 'in_progress' }],
      ['admin', 3, { priority: 'high' }],
    ],
    comments: [
      ['youssef', 5, 'Reproduit en préproduction : les e-mails saisis en majuscules ne sont plus reconnus.'],
      ['admin', 3, 'Le client relance : 40 utilisateurs sont bloqués.'],
      ['youssef', 1, 'Correctif en cours de validation.'],
    ],
  },
  {
    title: 'Imprimante réseau hors ligne chez le client',
    description:
      "L'imprimante réseau du service comptabilité d'Atlas Logistique n'apparaît plus sur le réseau depuis une coupure de courant.",
    category: 'hardware',
    priority: 'medium',
    requester: 'leila',
    createdBy: 'admin',
    createdHoursAgo: 5,
    history: [
      ['admin', 4.8, { assignedTo: 'youssef' }],
      ['admin', 4.5, { assignedTo: 'sara' }],
      ['sara', 4.2, { status: 'in_progress' }],
    ],
    comments: [
      ['sara', 4, 'Prise en main à distance planifiée avec le responsable informatique du client.'],
      ['sara', 2, "L'adresse IP de l'imprimante a changé après la coupure : reconfiguration en cours."],
    ],
  },
  {
    title: "L'application mobile se ferme au démarrage",
    description:
      "L'application mobile se ferme dès son lancement sur Android 15 pour les utilisateurs de Pharmacie Al Amal.",
    category: 'software',
    priority: 'high',
    requester: 'salma',
    createdBy: 'sara',
    createdHoursAgo: 50,
    history: [
      ['admin', 49.8, { assignedTo: 'youssef' }],
      ['youssef', 49.5, { status: 'in_progress' }],
      ['youssef', 47, { status: 'resolved' }],
    ],
    comments: [
      ['youssef', 49, 'Plantage identifié : permission de notifications manquante sur Android 15.'],
      ['youssef', 47, 'Version 3.2.1 publiée, le client confirme que l’application démarre.'],
    ],
  },
  {
    title: 'Export CSV vide',
    description: "L'export CSV du mois génère un fichier vide.",
    category: 'software',
    priority: 'low',
    requester: 'nawal',
    createdBy: 'admin',
    createdHoursAgo: 80,
    history: [
      ['admin', 79, { assignedTo: 'youssef' }],
      ['youssef', 78, { status: 'in_progress' }],
      ['admin', 76, { priority: 'medium' }],
      ['admin', 75, { assignedTo: 'sara' }],
      ['sara', 72, { title: 'Export CSV des commandes vide' }],
      [
        'sara',
        70,
        {
          description:
            "L'export CSV des commandes du mois génère un fichier vide pour la Pharmacie Al Amal, alors que 230 commandes s'affichent à l'écran.",
        },
      ],
      ['sara', 68, { requester: 'mehdi' }],
      ['sara', 60, { status: 'resolved' }],
      ['sara', 55, { status: 'in_progress' }],
      ['sara', 40, { status: 'resolved' }],
    ],
    comments: [
      ['sara', 70, "Le filtre de dates de l'export ignore le fuseau horaire : correctif à prévoir."],
      ['sara', 40, 'Correctif déployé, export vérifié avec le client.'],
    ],
  },
  {
    title: "Ajout d'un utilisateur au compte entreprise",
    description: 'Le client Atlas Logistique demande un accès pour sa nouvelle assistante de direction.',
    category: 'account',
    priority: 'low',
    requester: 'karim',
    createdBy: 'youssef',
    createdHoursAgo: 200,
    history: [
      ['admin', 190, { assignedTo: 'youssef' }],
      ['youssef', 160, { status: 'in_progress' }],
      ['youssef', 150, { status: 'resolved' }],
      ['youssef', 140, { status: 'closed' }],
    ],
    comments: [
      ['youssef', 150, 'Accès créé, identifiants envoyés au responsable du compte.'],
      ['admin', 145, "Le client confirme que l'accès fonctionne."],
    ],
  },
  {
    title: 'Site vitrine inaccessible',
    description:
      'Le site vitrine de Riad Immobilier affiche une erreur de certificat SSL : les visiteurs ne peuvent plus y accéder.',
    category: 'network',
    priority: 'high',
    requester: 'omar',
    createdBy: 'admin',
    createdHoursAgo: 100,
    history: [
      ['admin', 99, { assignedTo: 'sara' }],
      ['sara', 98.5, { status: 'in_progress' }],
      ['sara', 90, { status: 'resolved' }],
      ['sara', 80, { status: 'closed' }],
    ],
    comments: [
      ['sara', 98, 'Certificat expiré : le renouvellement automatique a échoué.'],
      ['admin', 95, 'Le client demande une estimation du délai.'],
      ['sara', 90, 'Certificat renouvelé et renouvellement automatique réparé.'],
    ],
  },
  {
    title: 'Notifications SMS non reçues',
    description: 'Les clients de Pharmacie Al Amal ne reçoivent plus les SMS de confirmation de commande.',
    category: 'software',
    priority: 'medium',
    requester: 'salma',
    createdBy: 'sara',
    createdHoursAgo: 150,
    history: [
      ['admin', 148, { assignedTo: 'youssef' }],
      ['youssef', 145, { status: 'in_progress' }],
      ['youssef', 130, { status: 'resolved' }],
      ['youssef', 120, { status: 'closed' }],
    ],
    comments: [
      ['youssef', 140, 'Le quota mensuel du fournisseur SMS était atteint.'],
      ['youssef', 130, 'Quota augmenté, les SMS sont de nouveau envoyés.'],
    ],
  },
];

interface Refs {
  staff: Record<Staff, string>;
  customers: Record<CustomerKey, string>;
}

/** Plays the history on the ticket as it was created, as the ticket service would. */
function replay(ticket: SeedTicket, refs: Refs) {
  const createdAt = hoursAgo(ticket.createdHoursAgo);
  const state = {
    title: ticket.title,
    description: ticket.description,
    category: ticket.category,
    requester: ticket.requester,
    priority: ticket.priority,
    assignedTo: null as Agent | null,
    status: 'open' as TicketStatus,
    dueAt: computeDueAt(createdAt, SLA_HOURS[ticket.priority]),
    resolvedAt: null as Date | null,
  };
  const requesterRef = (key: CustomerKey) => ({ id: refs.customers[key], name: customers[key].name });
  const agentRef = (key: Agent | null) => key && { id: refs.staff[key], name: STAFF_NAMES[key] };

  const activities: { authorId: string; type: ActivityType; changes: ActivityChange[]; createdAt: Date }[] = [
    { authorId: refs.staff[ticket.createdBy], type: 'created', changes: [], createdAt },
  ];
  for (const [author, hours, event] of ticket.history) {
    const at = hoursAgo(hours);
    const before = { ...state };
    Object.assign(state, event);
    if (state.priority !== before.priority) state.dueAt = computeDueAt(createdAt, SLA_HOURS[state.priority]);
    if (state.status === 'in_progress') state.resolvedAt = null;
    if (state.status === 'resolved' && before.status !== 'resolved') state.resolvedAt = at;

    const fields: ActivityChange[] = [
      { field: 'title', from: before.title, to: state.title },
      { field: 'description', from: before.description, to: state.description },
      { field: 'requester', from: requesterRef(before.requester), to: requesterRef(state.requester) },
      { field: 'category', from: before.category, to: state.category },
      { field: 'priority', from: before.priority, to: state.priority },
      { field: 'dueAt', from: before.dueAt.toISOString(), to: state.dueAt.toISOString() },
      { field: 'assignedTo', from: agentRef(before.assignedTo), to: agentRef(state.assignedTo) },
      { field: 'status', from: before.status, to: state.status },
    ];
    activities.push({
      authorId: refs.staff[author],
      type: 'assignedTo' in event ? 'assigned' : 'status' in event ? 'status_changed' : 'updated',
      changes: fields.filter(({ from, to }) => !isDeepStrictEqual(from, to)),
      createdAt: at,
    });
  }
  return { state, activities };
}

async function main() {
  // Start from an empty database so the seed can be re-run at any time.
  await prisma.$transaction([
    prisma.ticketComment.deleteMany(),
    prisma.ticket.deleteMany(),
    prisma.customer.deleteMany(),
    prisma.company.deleteMany(),
    prisma.user.deleteMany(),
    prisma.slaPolicy.deleteMany(),
  ]);

  await prisma.slaPolicy.createMany({
    data: Object.entries(SLA_HOURS).map(([priority, resolutionHours]) => ({
      priority: priority as TicketPriority,
      resolutionHours,
    })),
  });

  const [adminHash, agentHash] = await Promise.all([hashPassword('Admin123!'), hashPassword('Agent123!')]);
  const [admin, youssef, sara] = await prisma.$transaction([
    prisma.user.create({
      data: { name: STAFF_NAMES.admin, email: 'admin@helpdeskpro.ma', passwordHash: adminHash, role: 'admin' },
    }),
    prisma.user.create({
      data: { name: STAFF_NAMES.youssef, email: 'youssef@helpdeskpro.ma', passwordHash: agentHash, role: 'agent' },
    }),
    prisma.user.create({
      data: { name: STAFF_NAMES.sara, email: 'sara@helpdeskpro.ma', passwordHash: agentHash, role: 'agent' },
    }),
  ]);
  const staff: Record<Staff, string> = { admin: admin.id, youssef: youssef.id, sara: sara.id };

  const companyIds = {} as Record<CompanyName, string>;
  for (const name of COMPANIES) {
    companyIds[name] = (await prisma.company.create({ data: { name } })).id;
  }

  const customerIds = {} as Record<CustomerKey, string>;
  for (const [key, customer] of Object.entries(customers) as [CustomerKey, SeedCustomer][]) {
    const created = await prisma.customer.create({
      data: {
        name: customer.name,
        email: customer.email ?? null,
        phone: customer.phone ?? null,
        companyId: customer.company ? companyIds[customer.company] : null,
      },
    });
    customerIds[key] = created.id;
  }

  for (const ticket of tickets) {
    const { state, activities } = replay(ticket, { staff, customers: customerIds });
    // A closed ticket never changes again: its last update is its closing date.
    const lastActivityHoursAgo = Math.min(
      ticket.createdHoursAgo,
      ...ticket.history.map(([, hours]) => hours),
      ...ticket.comments.map(([, hours]) => hours),
    );

    await prisma.ticket.create({
      data: {
        title: state.title,
        description: state.description,
        category: state.category,
        priority: state.priority,
        status: state.status,
        requesterId: customerIds[state.requester],
        createdById: staff[ticket.createdBy],
        assignedToId: state.assignedTo && staff[state.assignedTo],
        createdAt: hoursAgo(ticket.createdHoursAgo),
        dueAt: state.dueAt,
        resolvedAt: state.resolvedAt,
        updatedAt: hoursAgo(lastActivityHoursAgo),
        activities: { create: activities },
        comments: {
          create: ticket.comments.map(([author, hours, message]) => ({
            authorId: staff[author],
            message,
            createdAt: hoursAgo(hours),
          })),
        },
      },
    });
  }

  const commentCount = tickets.reduce((sum, ticket) => sum + ticket.comments.length, 0);
  const activityCount = tickets.reduce((sum, ticket) => sum + 1 + ticket.history.length, 0);
  console.log(
    `Seed done: 3 SLA policies, 3 users, ${COMPANIES.length} companies, ${Object.keys(customers).length} customers, ${tickets.length} tickets, ${commentCount} comments, ${activityCount} activity entries.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
