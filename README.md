# Waste2Cash AI

MVP fonctionnel d’une infrastructure numérique de valorisation des invendus alimentaires et déchets organiques à Abidjan. Il couvre l’authentification par rôle, les lots, le diagnostic IA simulé, les scénarios, propositions, missions, réceptions, réorientation des rejets, portefeuilles simulés et indicateurs administratifs.

## Architecture

```text
waste2cash-ai/
├── apps/
│   ├── api/                 # API Express TypeScript
│   └── web/                 # React + Vite (socle)
├── packages/
│   ├── ai-engine/           # Contrats du fournisseur IA
│   ├── types/               # Types partagés
│   ├── ui/                  # Design tokens et futurs composants
│   └── validation/          # Schémas Zod partagés
├── prisma/
│   ├── schema.prisma        # Modèle métier
│   └── seed.ts              # Démonstration Abidjan
├── uploads/                 # Stockage local de développement
├── docker-compose.yml
└── .env.example
```

Le monolithe modulaire API partage un seul PostgreSQL. Les limites métier sont isolées en packages pour permettre une évolution sans introduire prématurément des microservices. Les montants utilisent `Decimal`, les suppressions sensibles ne sont pas en cascade, et les décisions IA sont historisables. `OPENAI_API_KEY` reste exclusivement côté serveur.

## Prérequis

- Node.js 20+
- npm 10+
- Docker Desktop avec Docker Compose

## Installation exacte

```bash
npm install
copy .env.example .env
docker compose up -d postgres
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
```

Sous macOS/Linux, remplacer `copy` par `cp`.

## Lancement et vérifications

```bash
npm run dev
npm run typecheck
npm run build
```

- Web : http://localhost:5173
- Santé API : http://localhost:4000/api/health
- Prisma Studio : `npm run db:studio`

## Comptes de démonstration

Tous utilisent `Password123!` (hash bcrypt, coût 12).

| Rôle | E-mail |
|---|---|
| Producteur | producer@waste2cash.demo |
| Collecteur | collector@waste2cash.demo |
| Valorisateur | valorizer@waste2cash.demo |
| Administrateur | admin@waste2cash.demo |
| Autorité | authority@waste2cash.demo |

Le seed crée sept organisations dans Marcory, Treichville, Cocody, Yopougon, Abobo, Adjamé et Port-Bouët, cinq lots, cinq capacités partenaires, le diagnostic des tomates et trois scénarios classés.

## Fonctionnalités livrées

- Landing page responsive et quatre navigations adaptées aux rôles.
- JWT access/refresh, bcrypt, contrôle RBAC et limitation des routes d’authentification.
- Cycle lot → diagnostic → scénarios → proposition → collecte → réception → distribution.
- Risque pondéré explicable, classement configurable et réorientation automatique au compost.
- Transactions Prisma pour la réception, la distribution et les portefeuilles simulés.
- Administration : indicateurs, carte, alertes, validation humaine et paramètres de distribution.
- Tests unitaires des calculs de risque, classement et équilibre financier.

Le MVP n’intègre aucun paiement réel. Le diagnostic ne remplace jamais un contrôle sanitaire humain.
