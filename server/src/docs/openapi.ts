import { z } from 'zod';
import { ActivityType, Role, TicketCategory, TicketPriority, TicketStatus } from '../generated/prisma/client.js';
import { loginSchema } from '../modules/auth/auth.schemas.js';
import { ACCESS_TOKEN_COOKIE } from '../modules/auth/auth.tokens.js';
import { createCommentSchema } from '../modules/comments/comments.schemas.js';
import { customerSchema } from '../modules/customers/customers.schemas.js';
import {
  assignTicketSchema,
  changeStatusSchema,
  createTicketSchema,
  updateTicketSchema,
} from '../modules/tickets/tickets.schemas.js';

/** Request bodies are generated from the Zod schemas the API validates with, so docs and validation cannot drift. */
function fromZod(schema: z.ZodType) {
  const jsonSchema = z.toJSONSchema(schema, { io: 'input' });
  delete jsonSchema.$schema;
  return jsonSchema;
}

const schemaRef = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const jsonContent = (schema: object) => ({ content: { 'application/json': { schema } } });
const requestBody = (schemaName: string) => ({ required: true, ...jsonContent(schemaRef(schemaName)) });
const withRequestId = { headers: { 'X-Request-Id': { $ref: '#/components/headers/RequestId' } } };
const response = (description: string, schemaName?: string) =>
  schemaName
    ? { description, ...withRequestId, ...jsonContent(schemaRef(schemaName)) }
    : { description, ...withRequestId };
const listResponse = (description: string, itemSchemaName: string) => ({
  description,
  ...withRequestId,
  ...jsonContent({
    type: 'object',
    properties: { data: { type: 'array', items: schemaRef(itemSchemaName) } },
    required: ['data'],
  }),
});
const errors = (...statuses: number[]) =>
  Object.fromEntries(statuses.map((status) => [status, { $ref: `#/components/responses/Error${status}` }]));
const errorResponse = (description: string) => ({ description, ...withRequestId, ...jsonContent(schemaRef('Error')) });

const uuid = { type: 'string', format: 'uuid' };
const dateTime = { type: 'string', format: 'date-time' };
const integer = { type: 'integer' };
const text = { type: 'string' };
const userRef = { type: 'object', properties: { id: uuid, name: text }, required: ['id', 'name'] };
const author = {
  type: 'object',
  properties: { id: uuid, name: text, role: { type: 'string', enum: Object.values(Role) } },
  required: ['id', 'name', 'role'],
};
const change = (fields: string[], value: object) => ({
  type: 'object',
  properties: { field: { type: 'string', enum: fields }, from: value, to: value },
  required: ['field', 'from', 'to'],
});
const contact = {
  email: { type: ['string', 'null'], format: 'email' },
  phone: { type: ['string', 'null'] },
  company: { oneOf: [schemaRef('Company'), { type: 'null' }] },
};
const pageMeta = {
  type: 'object',
  properties: { page: integer, pageSize: integer, total: integer, totalPages: integer },
  required: ['page', 'pageSize', 'total', 'totalPages'],
};
const searchParam = { name: 'search', in: 'query', schema: { type: 'string', maxLength: 100 } };
const pageParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'pageSize', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 } },
];
const ticketIdParam = { name: 'id', in: 'path', required: true, schema: uuid, description: 'Identifiant du ticket' };
const customerIdParam = { name: 'id', in: 'path', required: true, schema: uuid, description: 'Identifiant du client' };

export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'HelpDeskPro API',
    version: '1.0.0',
    description: [
      'API REST de gestion de tickets support avec suivi des délais de résolution (SLA).',
      '',
      '**Authentification** : appelez `POST /auth/login`. Le JWT est posé dans un cookie httpOnly',
      'et envoyé automatiquement avec chaque requête, y compris depuis cette page.',
      '',
      'Toutes les erreurs ont le format `{ "error": { "code", "message", "details?", "requestId?" } }`.',
    ].join('\n'),
  },
  servers: [{ url: '/api' }],
  tags: [
    { name: 'Auth', description: 'Connexion et session' },
    { name: 'Users', description: 'Personnel support' },
    { name: 'Dashboard', description: 'Indicateurs' },
    { name: 'Tickets', description: 'Cycle de vie des tickets' },
    { name: 'Comments', description: 'Historique des échanges' },
    { name: 'Customers', description: 'Clients et entreprises' },
  ],
  security: [{ cookieAuth: [] }],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: ACCESS_TOKEN_COOKIE,
        description: 'JWT posé par `POST /auth/login` dans un cookie httpOnly.',
      },
    },
    schemas: {
      LoginInput: fromZod(loginSchema),
      CreateTicketInput: fromZod(createTicketSchema),
      UpdateTicketInput: fromZod(updateTicketSchema),
      ChangeStatusInput: fromZod(changeStatusSchema),
      AssignTicketInput: fromZod(assignTicketSchema),
      CreateCommentInput: fromZod(createCommentSchema),
      CustomerInput: fromZod(customerSchema),
      User: {
        type: 'object',
        properties: {
          id: uuid,
          name: text,
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: Object.values(Role) },
        },
        required: ['id', 'name', 'email', 'role'],
      },
      Ticket: {
        type: 'object',
        properties: {
          id: uuid,
          title: text,
          description: text,
          category: { type: 'string', enum: Object.values(TicketCategory) },
          status: { type: 'string', enum: Object.values(TicketStatus) },
          priority: { type: 'string', enum: Object.values(TicketPriority) },
          dueAt: { ...dateTime, description: 'Échéance SLA' },
          resolvedAt: { type: ['string', 'null'], format: 'date-time' },
          createdAt: dateTime,
          updatedAt: dateTime,
          createdBy: userRef,
          assignedTo: { oneOf: [userRef, { type: 'null' }] },
          requester: {
            type: 'object',
            description: 'Client demandeur',
            properties: { id: uuid, name: text, ...contact },
            required: ['id', 'name', 'email', 'phone', 'company'],
          },
          slaStatus: {
            type: 'string',
            enum: ['on_track', 'overdue', 'met', 'breached'],
            description: 'État SLA calculé : dans les délais, en retard, respecté, dépassé',
          },
        },
        required: [
          'id',
          'title',
          'description',
          'category',
          'status',
          'priority',
          'dueAt',
          'resolvedAt',
          'createdAt',
          'updatedAt',
          'createdBy',
          'assignedTo',
          'requester',
          'slaStatus',
        ],
      },
      TicketPage: {
        type: 'object',
        properties: {
          data: { type: 'array', items: schemaRef('Ticket') },
          meta: pageMeta,
        },
        required: ['data', 'meta'],
      },
      Activity: {
        type: 'object',
        properties: {
          id: uuid,
          type: { type: 'string', enum: Object.values(ActivityType) },
          changes: {
            type: 'array',
            description: 'Champs modifiés avec leur ancienne et leur nouvelle valeur, vide pour une création',
            items: {
              oneOf: [
                change(['title', 'description'], text),
                change(['category'], { type: 'string', enum: Object.values(TicketCategory) }),
                change(['priority'], { type: 'string', enum: Object.values(TicketPriority) }),
                change(['status'], { type: 'string', enum: Object.values(TicketStatus) }),
                change(['dueAt'], dateTime),
                change(['assignedTo'], { oneOf: [userRef, { type: 'null' }] }),
                change(['requester'], userRef),
              ],
            },
          },
          createdAt: dateTime,
          author,
        },
        required: ['id', 'type', 'changes', 'createdAt', 'author'],
      },
      ActivityPage: {
        type: 'object',
        properties: { data: { type: 'array', items: schemaRef('Activity') }, meta: pageMeta },
        required: ['data', 'meta'],
      },
      Comment: {
        type: 'object',
        properties: {
          id: uuid,
          message: text,
          createdAt: dateTime,
          author,
        },
        required: ['id', 'message', 'createdAt', 'author'],
      },
      Company: {
        type: 'object',
        properties: { id: uuid, name: text },
        required: ['id', 'name'],
      },
      Customer: {
        type: 'object',
        properties: {
          id: uuid,
          name: text,
          ...contact,
          ticketCount: integer,
          createdAt: dateTime,
          updatedAt: dateTime,
        },
        required: ['id', 'name', 'email', 'phone', 'company', 'ticketCount', 'createdAt', 'updatedAt'],
      },
      CustomerPage: {
        type: 'object',
        properties: { data: { type: 'array', items: schemaRef('Customer') }, meta: pageMeta },
        required: ['data', 'meta'],
      },
      DashboardStats: {
        type: 'object',
        properties: {
          open: integer,
          inProgress: integer,
          overdue: { ...integer, description: 'Tickets open ou in_progress dont l’échéance est dépassée' },
          urgent: {
            type: 'array',
            maxItems: 5,
            description: 'Tickets open ou in_progress, échéance la plus proche d’abord',
            items: {
              type: 'object',
              properties: {
                id: uuid,
                title: text,
                status: { type: 'string', enum: ['open', 'in_progress'] },
                priority: { type: 'string', enum: Object.values(TicketPriority) },
                dueAt: dateTime,
                slaStatus: { type: 'string', enum: ['on_track', 'overdue'] },
                assignedTo: { oneOf: [userRef, { type: 'null' }] },
              },
              required: ['id', 'title', 'status', 'priority', 'dueAt', 'slaStatus', 'assignedTo'],
            },
          },
          team: {
            type: 'object',
            description: 'Admin uniquement : absent de la réponse pour un agent',
            properties: {
              unassigned: { ...integer, description: 'Tickets open ou in_progress sans agent' },
              workload: {
                type: 'array',
                description: 'Tous les agents, du plus chargé au moins chargé',
                items: {
                  type: 'object',
                  properties: { id: uuid, name: text, active: integer, overdue: integer },
                  required: ['id', 'name', 'active', 'overdue'],
                },
              },
            },
            required: ['unassigned', 'workload'],
          },
        },
        required: ['open', 'inProgress', 'overdue', 'urgent'],
      },
      ChartDay: {
        type: 'object',
        properties: {
          date: { type: 'string', format: 'date', description: 'Jour au Maroc (`Africa/Casablanca`)' },
          created: integer,
          onTime: { ...integer, description: 'Tickets résolus ce jour-là, dans les délais' },
          late: { ...integer, description: 'Tickets résolus ce jour-là, après l’échéance' },
        },
        required: ['date', 'created', 'onTime', 'late'],
      },
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', examples: ['TICKET_CLOSED'] },
              message: { type: 'string', examples: ['Impossible de commenter un ticket fermé.'] },
              details: {
                type: 'array',
                items: { type: 'object', properties: { field: text, message: text }, required: ['field', 'message'] },
              },
              requestId: {
                ...uuid,
                description:
                  'Présent uniquement sur une erreur 500 (`INTERNAL_ERROR`), égal à l’en-tête `X-Request-Id`.',
              },
            },
            required: ['code', 'message'],
          },
        },
        required: ['error'],
      },
    },
    responses: {
      Error400: errorResponse(
        'Données invalides (`VALIDATION_ERROR`), assignation à un non-agent (`INVALID_ASSIGNEE`) ou demandeur inexistant (`INVALID_REQUESTER`)',
      ),
      Error401: errorResponse(
        'Session absente ou expirée (`UNAUTHORIZED`), identifiants incorrects (`INVALID_CREDENTIALS`)',
      ),
      Error403: errorResponse('Action non autorisée pour ce rôle, ou origine refusée (`FORBIDDEN`)'),
      Error404: errorResponse('Ticket, client ou utilisateur introuvable (`NOT_FOUND`)'),
      Error409: errorResponse(
        "L'état du ticket interdit l'action (`INVALID_STATUS_TRANSITION`, `TICKET_CLOSED`, `TICKET_NOT_ASSIGNED`, `TICKET_FINISHED`, `TICKET_NOT_DELETABLE`, `TICKET_MODIFIED`), email déjà utilisé par un autre client (`CUSTOMER_EMAIL_TAKEN`) ou client qui a des tickets (`CUSTOMER_HAS_TICKETS`)",
      ),
      Error429: errorResponse('Trop de tentatives de connexion (`TOO_MANY_REQUESTS`)'),
    },
    headers: {
      RequestId: {
        description:
          'Identifiant unique de la requête, généré par le serveur. Il figure aussi dans les journaux du serveur.',
        schema: uuid,
      },
    },
  },
  paths: {
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Se connecter',
        description: 'Pose le JWT (8 h) dans un cookie httpOnly. Limité à 10 échecs par 15 minutes.',
        security: [],
        requestBody: requestBody('LoginInput'),
        responses: { 200: response('Utilisateur connecté', 'User'), ...errors(400, 401, 429) },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Utilisateur connecté',
        responses: { 200: response('Utilisateur courant', 'User'), ...errors(401) },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Se déconnecter',
        description: 'Supprime le cookie de session.',
        security: [],
        responses: { 204: response('Déconnecté') },
      },
    },
    '/users': {
      get: {
        tags: ['Users'],
        summary: 'Lister le personnel',
        parameters: [{ name: 'role', in: 'query', schema: { type: 'string', enum: Object.values(Role) } }],
        responses: { 200: listResponse('Utilisateurs, sans mot de passe', 'User'), ...errors(400, 401) },
      },
    },
    '/dashboard/stats': {
      get: {
        tags: ['Dashboard'],
        summary: 'Indicateurs du tableau de bord',
        description:
          'Admin : tous les tickets, plus la charge de l’équipe (`team`). Agent : uniquement ceux qui lui sont assignés.',
        responses: { 200: response('Indicateurs', 'DashboardStats'), ...errors(401) },
      },
    },
    '/dashboard/chart': {
      get: {
        tags: ['Dashboard'],
        summary: 'Tickets créés et résolus par jour',
        description:
          'Du plus ancien jour à aujourd’hui, jours vides compris. Admin : tous les tickets. Agent : uniquement ceux qui lui sont assignés.',
        parameters: [
          {
            name: 'days',
            in: 'query',
            schema: { type: 'integer', enum: [7, 30], default: 7 },
            description: 'Période en jours',
          },
        ],
        responses: { 200: listResponse('Un élément par jour', 'ChartDay'), ...errors(400, 401) },
      },
    },
    '/tickets': {
      get: {
        tags: ['Tickets'],
        summary: 'Lister les tickets',
        description:
          'Filtres combinables et recherche dans le titre, la description, le nom du demandeur ou son entreprise. Tri : plus récents d’abord.',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: Object.values(TicketStatus) } },
          { name: 'category', in: 'query', schema: { type: 'string', enum: Object.values(TicketCategory) } },
          { name: 'priority', in: 'query', schema: { type: 'string', enum: Object.values(TicketPriority) } },
          { name: 'assignedTo', in: 'query', schema: uuid, description: "Identifiant de l'agent assigné" },
          { name: 'requester', in: 'query', schema: uuid, description: 'Identifiant du client demandeur' },
          searchParam,
          ...pageParams,
        ],
        responses: { 200: response('Page de tickets', 'TicketPage'), ...errors(400, 401) },
      },
      post: {
        tags: ['Tickets'],
        summary: 'Créer un ticket',
        description: 'Le ticket est créé `open` et non assigné ; son échéance SLA dépend de la priorité.',
        requestBody: requestBody('CreateTicketInput'),
        responses: { 201: response('Ticket créé', 'Ticket'), ...errors(400, 401) },
      },
    },
    '/tickets/{id}': {
      parameters: [ticketIdParam],
      get: {
        tags: ['Tickets'],
        summary: 'Détail d’un ticket',
        responses: { 200: response('Ticket', 'Ticket'), ...errors(400, 401, 404) },
      },
      put: {
        tags: ['Tickets'],
        summary: 'Modifier le contenu',
        description:
          'Admin, ou agent créateur ou assigné. Une nouvelle priorité recalcule l’échéance tant que le ticket est `open` ou `in_progress`.',
        requestBody: requestBody('UpdateTicketInput'),
        responses: { 200: response('Ticket modifié', 'Ticket'), ...errors(400, 401, 403, 404, 409) },
      },
      delete: {
        tags: ['Tickets'],
        summary: 'Supprimer un ticket',
        description: 'Admin uniquement, ticket `open` uniquement. Ses commentaires sont supprimés avec lui.',
        responses: { 204: response('Ticket supprimé'), ...errors(400, 401, 403, 404, 409) },
      },
    },
    '/tickets/{id}/status': {
      parameters: [ticketIdParam],
      patch: {
        tags: ['Tickets'],
        summary: 'Changer le statut',
        description:
          'Admin, ou agent assigné. Transitions : `open` → `in_progress` | `resolved`, `in_progress` → `resolved`, `resolved` → `in_progress` | `closed`. Quitter `open` exige un agent assigné.',
        requestBody: requestBody('ChangeStatusInput'),
        responses: { 200: response('Ticket mis à jour', 'Ticket'), ...errors(400, 401, 403, 404, 409) },
      },
    },
    '/tickets/{id}/assign': {
      parameters: [ticketIdParam],
      patch: {
        tags: ['Tickets'],
        summary: 'Assigner ou désassigner',
        description: 'Admin uniquement. `assignedTo: null` désassigne : un ticket `in_progress` repasse alors `open`.',
        requestBody: requestBody('AssignTicketInput'),
        responses: { 200: response('Ticket mis à jour', 'Ticket'), ...errors(400, 401, 403, 404, 409) },
      },
    },
    '/tickets/{id}/comments': {
      parameters: [ticketIdParam],
      get: {
        tags: ['Comments'],
        summary: 'Historique des commentaires',
        description: 'Ordre chronologique.',
        responses: { 200: listResponse('Commentaires', 'Comment'), ...errors(400, 401, 404) },
      },
      post: {
        tags: ['Comments'],
        summary: 'Ajouter un commentaire',
        description: 'Refusé si le ticket est fermé.',
        requestBody: requestBody('CreateCommentInput'),
        responses: { 201: response('Commentaire ajouté', 'Comment'), ...errors(400, 401, 404, 409) },
      },
    },
    '/tickets/{id}/activity': {
      parameters: [ticketIdParam],
      get: {
        tags: ['Tickets'],
        summary: 'Historique des modifications',
        description: 'De la plus récente à la plus ancienne.',
        parameters: pageParams,
        responses: { 200: response('Page d’activité', 'ActivityPage'), ...errors(400, 401, 404) },
      },
    },
    '/customers': {
      get: {
        tags: ['Customers'],
        summary: 'Lister les clients',
        description: 'Recherche dans le nom, l’email, le téléphone ou l’entreprise. Tri : par nom.',
        parameters: [searchParam, ...pageParams],
        responses: { 200: response('Page de clients', 'CustomerPage'), ...errors(400, 401) },
      },
      post: {
        tags: ['Customers'],
        summary: 'Créer un client',
        description:
          'Un email ou un téléphone est obligatoire. L’entreprise (2 à 100 caractères) est créée si elle n’existe pas. Téléphone : 6 à 20 caractères.',
        requestBody: requestBody('CustomerInput'),
        responses: { 201: response('Client créé', 'Customer'), ...errors(400, 401, 409) },
      },
    },
    '/customers/{id}': {
      parameters: [customerIdParam],
      get: {
        tags: ['Customers'],
        summary: 'Détail d’un client',
        responses: { 200: response('Client', 'Customer'), ...errors(400, 401, 404) },
      },
      put: {
        tags: ['Customers'],
        summary: 'Modifier un client',
        description:
          'Remplace toute la fiche : un champ absent est vidé. Mêmes règles qu’à la création. Une entreprise sans client est supprimée.',
        requestBody: requestBody('CustomerInput'),
        responses: { 200: response('Client modifié', 'Customer'), ...errors(400, 401, 404, 409) },
      },
      delete: {
        tags: ['Customers'],
        summary: 'Supprimer un client',
        description: 'Admin uniquement, client sans ticket uniquement.',
        responses: { 204: response('Client supprimé'), ...errors(400, 401, 403, 404, 409) },
      },
    },
    '/companies': {
      get: {
        tags: ['Customers'],
        summary: 'Suggérer des entreprises',
        description: '10 résultats au plus, triés par nom.',
        parameters: [searchParam],
        responses: { 200: listResponse('Entreprises', 'Company'), ...errors(400, 401) },
      },
    },
  },
};
