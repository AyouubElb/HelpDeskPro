# HelpDeskPro

[![CI](https://github.com/AyouubElb/HelpDeskPro/actions/workflows/ci.yml/badge.svg)](https://github.com/AyouubElb/HelpDeskPro/actions/workflows/ci.yml)

**[Essayer la démo en ligne](https://helpdeskpro-demo.vercel.app)** : connexion en un clic avec « Comme Admin » ou « Comme Agent ».

Système de tickets support avec suivi des délais de résolution (SLA) : le personnel enregistre les demandes des clients, l'admin les répartit entre les agents, les agents les traitent, et chacun voit d'un coup d'œil ce qui est en retard.

Application PERN : **PostgreSQL · Express · React (Vite) · Node.js**, en TypeScript de bout en bout.

## Aperçu

| Connexion                                                                                    | Tableau de bord                                                                                           |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ![Page de connexion, un cahier ouvert avec deux boutons de démo](docs/screenshots/login.png) | ![Tableau de bord de l'admin : indicateurs, tickets urgents et graphique](docs/screenshots/dashboard.png) |
| **Liste des tickets**                                                                        | **Fiche d'un ticket**                                                                                     |
| ![Liste des tickets avec filtres, statuts et échéances](docs/screenshots/tickets.png)        | ![Fiche d'un ticket : description, commentaires, statut et assignation](docs/screenshots/ticket.png)      |

## Fonctionnalités

- **Connexion** par e-mail et mot de passe ; session de 8 heures dans un cookie `httpOnly`.
- **Tableau de bord** selon le rôle : l'agent voit ses tickets, l'admin ceux de toute l'équipe. Tickets ouverts, en cours, en retard (SLA), les 5 plus urgents, et un graphique des tickets créés, résolus à temps et résolus en retard sur 7 ou 30 jours. L'admin voit aussi les tickets non assignés et la charge de chaque agent.
- **Liste des tickets** : filtres par statut, catégorie, priorité et agent assigné, recherche dans le titre, la description, le demandeur ou son entreprise, pagination. Les filtres sont dans l'URL (lien partageable, bouton retour).
- **Fiche d'un ticket** : description, demandeur, commentaires, changement de statut, assignation, suivi SLA (échéance, état), modification et suppression, historique des changements (qui, quand, ancienne et nouvelle valeur).
- **Clients** : liste avec recherche, fiche avec coordonnées, entreprise et tickets, création depuis le formulaire d'un ticket.
- **Règles métier** : cycle de vie `open → in_progress → resolved → closed` avec réouverture, ticket fermé figé, permissions admin / agent, SLA calculé selon la priorité (haute 4 h, moyenne 24 h, basse 72 h).
- **Bonus** : documentation Swagger de l'API, pagination côté serveur.

## Documentation

| Document                                                                                               | Contenu                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| [docs/CONCEPTION.md](docs/CONCEPTION.md)                                                               | Modèle de données (ERD), clés primaires et étrangères, contraintes, index, règles métier, API et gestion des erreurs                         |
| [server/prisma/migrations/…/migration.sql](server/prisma/migrations/20261013214935_init/migration.sql) | Script SQL de création de la base (tables, enums, clés, contraintes CHECK, index dont trigram)                                               |
| [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)                                                         | Design system de l'interface : couleurs, typographie, composants, rédaction                                                                  |
| Swagger                                                                                                | [En ligne](https://helpdeskpro-demo.vercel.app/api/docs/), ou http://localhost:3000/api/docs une fois l'API lancée (JSON : `/api/docs.json`) |

## Stack

| Partie            | Technologies                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Base de données   | PostgreSQL (extensions `pg_trgm` pour la recherche et `citext` pour les noms d'entreprise), Prisma 7 (schéma, migrations, seed) |
| API (`server/`)   | Node.js, Express 5, TypeScript, Zod (validation), JWT + bcrypt, helmet, CORS, rate limiting, Swagger UI                         |
| Front (`client/`) | React 19, Vite, TypeScript, React Router, TanStack Query + axios, react-hook-form + Zod, Tailwind CSS v4, sonner                |

## Prérequis

- Node.js 22 ou plus récent
- PostgreSQL 14 ou plus récent, avec un utilisateur autorisé à créer une base

## Installation et lancement

### 1. API

```bash
cd server
npm install
cp .env.example .env      # puis renseigner DATABASE_URL et JWT_SECRET
npm run db:generate       # génère le client Prisma
npm run db:migrate        # crée la base helpdeskpro et applique la migration
npm run db:seed           # 1 admin, 2 agents, 3 entreprises, 7 clients, 10 tickets, 20 commentaires, 43 entrées d'historique
npm run dev               # API sur http://localhost:3000
```

### 2. Front

Dans un second terminal :

```bash
cd client
npm install
cp .env.example .env
npm run dev               # application sur http://localhost:5173
```

Le front doit tourner sur le port **5173** : c'est l'origine autorisée par l'API (`CLIENT_URL`, utilisée par CORS et par la protection CSRF).

## Rôles

Les boutons « Comme Admin » et « Comme Agent » de la page de connexion ouvrent une session en un clic, en ligne comme en local (`VITE_DEMO_LOGIN=true`).

L'admin répartit les tickets (assignation) et peut tout faire ; un agent voit tous les tickets, modifie ceux qu'il a créés ou qui lui sont assignés, et change le statut de ses tickets assignés.

## Variables d'environnement

**`server/.env`**

| Variable       | Exemple                                                     | Rôle                                                    |
| -------------- | ----------------------------------------------------------- | ------------------------------------------------------- |
| `NODE_ENV`     | `development`                                               | `production` active le cookie `Secure`                  |
| `PORT`         | `3000`                                                      | Port de l'API                                           |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/helpdeskpro` | Connexion PostgreSQL                                    |
| `CLIENT_URL`   | `http://localhost:5173`                                     | Origine du front autorisée (CORS et contrôle d'origine) |
| `JWT_SECRET`   | 32 caractères aléatoires minimum                            | Signature des jetons de session                         |

Les variables sont validées au démarrage : l'API refuse de démarrer si l'une d'elles manque ou est invalide.

**`client/.env`**

| Variable          | Exemple                     | Rôle                                                                                                                                  |
| ----------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL`    | `http://localhost:3000/api` | Adresse de l'API                                                                                                                      |
| `VITE_DEMO_LOGIN` | `true`                      | Affiche les deux boutons de démo sur la page de connexion ; toute autre valeur les masque. À ne jamais activer avec de vraies données |

## Déploiement de la démo

Le front et l'API tournent sur **Vercel**, à la même adresse, et la base chez **Neon**. La configuration est dans [vercel.json](vercel.json).

1. Un push sur `main` lance les trois vérifications GitHub (`server`, `client`, `e2e`) et le build Vercel, qui applique les migrations en attente sur Neon.
2. La nouvelle version passe en ligne seulement si les trois vérifications sont vertes. Sinon, l'ancienne reste en place.

Les autres branches ne sont jamais déployées.

Variables à définir dans Vercel, environnement Production :

| Variable                 | Valeur                                             |
| ------------------------ | -------------------------------------------------- |
| `DATABASE_URL` (secrète) | Connexion directe à Neon, sans `-pooler`           |
| `JWT_SECRET` (secrète)   | Une valeur aléatoire, différente de celle en local |
| `CLIENT_URL`             | `https://helpdeskpro-demo.vercel.app`              |
| `VITE_API_URL`           | `/api`                                             |
| `VITE_DEMO_LOGIN`        | `true`                                             |

Remettre les données de démo à zéro : `npm run db:seed:hosted` dans `server`, à faire de préférence avant de partager le lien.

## Base de données hébergée

La démo en ligne utilise une base PostgreSQL gérée chez **Neon**. Le développement, les tests et la CI restent sur la base locale : Neon n'est touché que par la démo en ligne (son API et son build) et par les trois scripts `*:hosted` ci dessous.

**Créer `server/.env.hosted`** (ignoré par git, ne jamais le committer) :

1. Dans la console Neon, bouton **Connect**, base `helpdeskpro`, **Connection pooling désactivé** : l'hôte ne doit pas contenir `-pooler`, car `migrate deploy` a besoin d'une connexion directe.
2. Copier la chaîne de connexion et remplacer tout ce qui suit `?` par `sslmode=verify-full` (chiffrement et vérification du certificat du serveur).
3. Enregistrer une seule ligne :

```
DATABASE_URL=postgresql://<rôle>:<mot de passe>@<hôte>/helpdeskpro?sslmode=verify-full
```

Seul `DATABASE_URL` vient de ce fichier ; les autres variables restent lues dans `server/.env`. Si `.env.hosted` manque, les scripts s'arrêtent avant toute connexion.

| Commande (dans `server`)   | Effet                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| `npm run db:deploy:hosted` | Applique les migrations en attente sur Neon. Ne supprime jamais de données.              |
| `npm run db:seed:hosted`   | **Vide puis recharge** les données de démo sur Neon : c'est la remise à zéro de la démo. |
| `npm run dev:hosted`       | Lance l'API locale sur la base Neon.                                                     |

> **Attention :** avec `dev:hosted`, tout ce que vous créez ou modifiez part dans la démo en ligne. `db:seed:hosted` efface tout et remet les données de démo.

Seul `migrate deploy` s'exécute sur Neon : un changement de schéma se crée en local avec `db:migrate`, est committé, puis appliqué par le build Vercel au push sur `main`. `db:deploy:hosted` fait la même chose à la main.

Si `db:seed:hosted` échoue avec `P2028` juste après une période d'inactivité, il suffit de le relancer : le réveil de la base a dépassé le délai de 2 secondes accordé à la transaction.

## Scripts

| Dossier            | Commande                           | Effet                                                                                                 |
| ------------------ | ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `server`           | `npm run dev`                      | API en mode développement (rechargement automatique)                                                  |
| `server`           | `npm run build` puis `npm start`   | Compilation TypeScript puis lancement en production                                                   |
| `server`           | `npm run typecheck`                | Vérification des types                                                                                |
| `server`           | `npm run db:migrate` / `db:deploy` | Applique les migrations (développement / production)                                                  |
| `server`           | `npm run db:seed`                  | Insère les données de test                                                                            |
| `server`           | `npm run db:reset`                 | Recrée la base à vide (supprime toutes les données)                                                   |
| `server`           | `npm run db:deploy:hosted`         | Applique les migrations sur la base hébergée (Neon)                                                   |
| `server`           | `npm run db:seed:hosted`           | Remet à zéro les données de la démo hébergée                                                          |
| `server`           | `npm run dev:hosted`               | API locale branchée sur la base hébergée (écrit dans la démo)                                         |
| `client`           | `npm run dev`                      | Front en mode développement                                                                           |
| `client`           | `npm run build`                    | Vérification des types et build de production dans `client/dist`                                      |
| `server`, `client` | `npm run format`                   | Formate le code avec Prettier                                                                         |
| `server`, `client` | `npm run format:check`             | Vérifie le formatage sans modifier les fichiers                                                       |
| `server`, `client` | `npm run lint`                     | ESLint, aucun avertissement toléré                                                                    |
| `server`, `client` | `npm run check`                    | Ce que vérifie la CI : formatage, lint, types, tests et build. Dans `server`, PostgreSQL doit tourner |

## Tests

Les tests ne touchent jamais la base de développement `helpdeskpro`. Ils utilisent deux bases dédiées sur le même serveur PostgreSQL que `DATABASE_URL` (seul le nom de la base change) :

| Base               | Utilisée par                 | Préparée par                                                                                                           |
| ------------------ | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `helpdeskpro_test` | Tests d'intégration de l'API | Vitest, à chaque lancement : création si absente, migrations, politiques SLA. Les tables sont vidées avant chaque test |
| `helpdeskpro_e2e`  | Parcours Playwright          | `npm run serve:e2e`, à chaque lancement : création si absente, migrations, seed                                        |

PostgreSQL doit tourner avant les tests d'intégration et E2E (par exemple `pg_ctl start` s'il n'est pas installé comme service).

| Dossier  | Commande             | Effet                                                                                    |
| -------- | -------------------- | ---------------------------------------------------------------------------------------- |
| `server` | `npm test`           | Tests unitaires et d'intégration                                                         |
| `server` | `npm run test:unit`  | Tests unitaires seuls, sans base de données                                              |
| `server` | `npm run test:int`   | Tests d'intégration seuls (requêtes HTTP sur une vraie base)                             |
| `server` | `npm run test:watch` | Vitest en mode surveillance                                                              |
| `client` | `npm test`           | Tests unitaires et tests de pages (API simulée par MSW, l'API n'a pas besoin de tourner) |
| `client` | `npm run test:watch` | Vitest en mode surveillance                                                              |
| `client` | `npm run test:e2e`   | 5 parcours dans Chromium ; démarre lui-même l'API (port 3100) et le front (port 5174)    |

Avant le premier `npm run test:e2e`, installez Chromium dans `client/` : `npx playwright install chromium`.

Sous Windows, lancez les tests depuis un chemin dont la lettre de lecteur est en majuscule (`D:\…` et non `d:\…`) : sinon Vitest 5 échoue avec « Vitest failed to find the runner » ([vitest-dev/vitest#11872](https://github.com/vitest-dev/vitest/issues/11872)).

## Structure du dépôt

```
docs/                     Conception (ERD, contraintes, règles) et design system
server/
  prisma/                 Schéma, migration SQL, seed
  src/
    modules/              Une fonctionnalité par dossier : auth, users, dashboard, customers, tickets, comments, activity
                          (routes → controller → service, schémas Zod)
    middlewares/          Authentification, rôles, contrôle d'origine, erreurs
    docs/openapi.ts       Documentation Swagger (OpenAPI 3.1)
client/
  src/
    pages/                Connexion, tableau de bord, liste et fiche des tickets et des clients
    components/           Mise en page, panneaux du ticket, formulaire, dialogue, badges
    lib/                  Client API, hooks TanStack Query, schémas Zod, règles des tickets
```
