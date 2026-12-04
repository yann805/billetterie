# 🎫 Billetterie — Plateforme Web de Billetterie pour Festival Culturel (P23)

Application Web complète de billetterie permettant de **publier, découvrir, réserver, acheter et contrôler** les billets d'événements culturels.

> **SRS v2.0** — Projet P23. Stack : Node.js + Express + TypeScript (backend), React + TypeScript + Tailwind (frontend), MongoDB (Replica Set + transactions), Redis (Sentinel + verrous + file d'attente), Docker, k6.

---

## 📑 Sommaire

1. [Aperçu & architecture](#1-apéro--architecture)
2. [Stack technique](#2-stack-technique)
3. [Prérequis](#3-prérequis)
4. [Structure du projet](#4-structure-du-projet)
5. [Démarrage rapide (développement)](#5-démarrage-rapide-développement)
6. [Déploiement production (Docker Compose)](#6-déploiement-production-docker-compose)
7. [Configuration (.env)](#7-configuration-env)
8. [Seed — données de démonstration](#8-seed--données-de-démonstration)
9. [Comptes de démonstration](#9-comptes-de-démonstration)
10. [Les quatre espaces & routes](#10-les-quatre-espaces--routes)
11. [API REST — endpoints](#11-api-rest--endpoints)
12. [Garanties de concurrence (anti-double-vente)](#12-garanties-de-concurrence-anti-double-vente)
13. [Tests de charge (k6)](#13-tests-de-charge-k6)
14. [Dépannage](#14-dépannage)
15. [Checklist de mise en production](#15-checklist-de-mise-en-production)

---

## 1. Aperçu & architecture

La plateforme est composée de **quatre espaces indépendants** avec interfaces, navigations et autorisations séparées :

| Espace | Route d'accès | Rôle requis | Description |
|--------|--------------|-------------|-------------|
| **Public** (Visitor) | `/` | Aucun | Accueil, listing, détail événements, catégories |
| **Acheteur** (Customer) | `/dashboard` | `customer` | Tableau de bord, billets, commandes, profil, achat |
| **Admin** | `/admin/login` | `admin`/`superadmin` | Gestion événements, médias, ventes, agents, analytics |
| **Agent** (Check-in) | `/check-in/login` | `agent` | Scan QR, validation atomique, historique |

**Architecture** :

```
┌────────────┐     ┌────────────┐     ┌──────────────────────────────┐
│  Frontend  │────▶│   nginx    │────▶│          Backend (Node)       │
│  React/Vite│     │  (proxy)   │     │   Express + TypeScript        │
└────────────┘     └────────────┘     └───────┬───────────────┬────────┘
                                              │               │
                                   ┌──────────▼─────┐  ┌──────▼───────┐
                                   │   MongoDB      │  │    Redis     │
                                   │  Replica Set   │  │ + Sentinel   │
                                   │ (3 nœuds, TX)  │  │ (locks+file) │
                                   └────────────────┘  └──────────────┘
```

- **MongoDB Replica Set** (3 nœuds) → transactions multi-documents, élection automatique, write concern majority.
- **Redis + Sentinel** → verrous temporaires (`SET NX EX 600`), file d'attente (Sorted Sets), haute disponibilité.
- **L'absence de survente** est garantie par : verrous Redis + transactions MongoDB + index unique `{eventId, seatId}`.

---

## 2. Stack technique

| Couche | Technologie |
|--------|-------------|
| Backend | Node.js 20, Express 4, TypeScript 5, Mongoose 8 |
| Frontend | React 18, TypeScript 5, Vite 5, Tailwind CSS 3 |
| State/Data | TanStack Query 5, Zustand, React Router 6 |
| UI | Tailwind CSS, Lucide Icons, Recharts |
| Base de données | MongoDB 7 (Replica Set) |
| Cache/Concurrency | Redis 7 (Sentinel) |
| Auth | JWT (httpOnly cookie + Authorization header), bcryptjs |
| Médias | Multer (local) / S3-compatible |
| PDF/QR | PDFKit, qrcode |
| Validation | Zod |
| Conteneurisation | Docker, Docker Compose |
| Tests de charge | k6 |

---

## 3. Prérequis

- **Node.js** ≥ 18 (recommandé 20)
- **npm** ≥ 9
- **Docker** ≥ 24 + **Docker Compose** v2
- **Git**

Optionnel pour les tests de charge :
- **k6** ([installation](https://k6.io/docs/get-started/installation/))

---

## 4. Structure du projet

```
billetterie/
├── README.md                  ← Ce guide
├── docker-compose.yml         ← Stack production (HA: 3 mongo, redis sentinel, app)
├── docker-compose.dev.yml     ← Stack dev (mongo single-replica + redis)
├── .gitignore
├── docker/
│   ├── mongo-init.js          ← Init du Replica Set
│   └── sentinel.conf          ← Config Redis Sentinel
│
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── Dockerfile
│   ├── .env.example
│   ├── scripts/
│   │   └── seed.ts            ← Données de démonstration
│   └── src/
│       ├── index.ts           ← Bootstrap serveur + tâches de fond
│       ├── app.ts             ← Configuration Express
│       ├── config/            ← env, db (Mongo), redis (Sentinel + locks)
│       ├── models/            ← 14 collections Mongoose
│       ├── middleware/        ← auth (JWT+RBAC), error, rateLimit, logger
│       ├── utils/             ← jwt, password, qr, pdf, ids, logger, api, errors
│       └── modules/
│           ├── auth/          ← register, login, logout, me, reset password
│           ├── events/        ← listing public, détail, sièges, catégories
│           ├── queue/         ← file d'attente (Redis Sorted Sets)
│           ├── reservations/  ← verrous Redis + transaction Mongo
│           ├── payments/      ← simulateur + transaction anti-double-vente
│           ├── tickets/       ← mes billets, PDF, QR
│           ├── users/         ← dashboard acheteur, commandes, profil
│           ├── admin/         ← CRUD events, dashboard, analytics, agents, ventes
│           ├── checkin/       ← scan QR + validation atomique
│           └── media/         ← upload Multer (local/S3)
│
├── frontend/
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── Dockerfile             ← Build + nginx
│   ├── nginx.conf             ← SPA + proxy /api
│   ├── .env.example
│   └── src/
│       ├── main.tsx           ← Bootstrap React + QueryClient + Router
│       ├── App.tsx            ← Routes des 4 espaces
│       ├── index.css          ← Tailwind + composants UI
│       ├── api/               ← client axios + types
│       ├── contexts/          ← AuthContext, ToastContext
│       ├── components/        ← ui/, layout/, public/, customer/
│       ├── routes/            ← guards (RequireAuth/Admin/Agent/PublicOnly)
│       └── pages/
│           ├── public/        ← Home, Events, EventDetail, Categories, NotFound
│           ├── auth/          ← Login, Register, Forgot, Reset
│           ├── customer/      ← Dashboard, Tickets, Orders, Profile, BuyFlow
│           ├── admin/         ← Login, Dashboard, Events, EventForm, Seats, Sales, Agents, Analytics, Users
│           └── checkin/       ← Login, Dashboard, Scanner, History
│
└── load-tests/
    └── k6-script.js           ← 5000 VUs / 50000 tentatives
```

---

## 5. Démarrage rapide (développement)

### Étape 1 — Décompresser le projet

```bash
unzip billetterie.zip
cd billetterie
```

### Étape 2 — Lancer l'infrastructure (MongoDB + Redis) via Docker

```bash
docker compose -f docker-compose.dev.yml up -d
```

Cela démarre :
- **MongoDB** sur `localhost:27017` (en mode Replica Set single-node — requis pour les transactions)
- **Redis** sur `localhost:6379`

Vérifiez que le Replica Set est initialisé (le service `mongo-init` le fait automatiquement) :

```bash
docker compose -f docker-compose.dev.yml logs mongo-init
# Vous devez voir : "Replica set already initialized" ou un résultat rs.initiate
```

### Étape 3 — Configurer et lancer le backend

```bash
cd backend
cp .env.example .env
npm install
npm run seed     # crée les comptes de démo + événements + plan de salle
npm run dev      # http://localhost:5000
```

Le backend démarre sur **http://localhost:5000**. Vérifiez :
- Health : http://localhost:5000/health
- API root : http://localhost:5000/api

### Étape 4 — Configurer et lancer le frontend

Dans un **second terminal** :

```bash
cd frontend
cp .env.example .env
npm install
npm run dev      # http://localhost:5173
```

Le frontend démarre sur **http://localhost:5173** avec un proxy `/api` → `http://localhost:5000`.

### Étape 5 — Utiliser l'application

Ouvrez **http://localhost:5173** :
- La page d'accueil affiche les événements de démonstration (aucune connexion requise).
- Cliquez sur un événement → « Acheter un billet ».
- Connectez-vous avec un compte de démo (voir ci-dessous) → file d'attente → plan de salle → paiement → billet avec QR Code.
- Accès admin : http://localhost:5173/admin/login
- Accès agent : http://localhost:5173/check-in/login

---

## 6. Déploiement production (Docker Compose)

Le fichier `docker-compose.yml` déploie la stack **complète haute disponibilité** :

- 3 nœuds MongoDB (Replica Set `rs0`)
- Redis Master + 2 réplicas + 3 Sentinels
- Backend (image production)
- Frontend (nginx servant le build + proxy API)

### Étape 1 — Préparer les `.env`

```bash
cd backend
cp .env.example .env
# Éditez .env : changez JWT_SECRET, COOKIE_SECRET, CORS_ORIGIN, etc.
```

> **Important production** : générez des secrets forts :
> ```bash
> node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
> ```

### Étape 2 — Construire et démarrer

```bash
cd ..   # retour à la racine billetterie/
docker compose up -d --build
```

Le premier build peut prendre 5–10 minutes (téléchargement + compilation backend & frontend).

### Étape 3 — Initialiser le Replica Set

Le service `mongo-init` le fait automatiquement. Vérifiez :

```bash
docker compose logs mongo-init
```

### Étape 4 — Seeder les données de démonstration

Le seed se lance depuis l'hôte contre le Mongo dockerisé (port 27017 exposé) :

```bash
cd backend
MONGODB_URI="mongodb://localhost:27017/billetterie?directConnection=true" \
REDIS_URL="redis://localhost:6379" \
npm run seed
```

> `directConnection=true` est nécessaire depuis l'hôte : le replica set annonce les
> noms internes `mongo1/mongo2/mongo3`, que la machine hôte ne peut pas résoudre.
>
> En production réelle, remplacez le seed par vos vrais événements via l'espace admin.

### Étape 5 — Accéder à l'application

- **Frontend** : http://localhost:8080
- **Backend API** : http://localhost:5000
- **Admin** : http://localhost:8080/admin/login
- **Agent** : http://localhost:8080/check-in/login

### Commandes utiles

```bash
docker compose ps                  # voir les services
docker compose logs -f backend     # logs backend
docker compose logs -f mongo1      # logs mongo primary
docker compose restart backend     # redémarrer le backend
docker compose down                # tout arrêter
docker compose down -v             # tout arrêter + supprimer les volumes
```

---

## 7. Configuration (.env)

### Backend (`backend/.env`)

| Variable | Défaut | Description |
|----------|--------|-------------|
| `NODE_ENV` | development | Environnement |
| `PORT` | 5000 | Port d'écoute |
| `CORS_ORIGIN` | http://localhost:5173 | Origines autorisées (séparées par virgules) |
| `JWT_SECRET` | — | Secret de signature JWT (**à changer en prod**) |
| `COOKIE_SECRET` | — | Secret cookies (**à changer en prod**) |
| `MONGODB_URI` | …?replicaSet=rs0 | URI du Replica Set MongoDB |
| `REDIS_URL` | redis://localhost:6379 | URL Redis (standalone) |
| `REDIS_SENTINEL_ENABLED` | false | Active Sentinel (HA) |
| `REDIS_SENTINEL_HOSTS` | localhost:26379 | Hôtes Sentinel |
| `RESERVATION_TTL_SECONDS` | 600 | Durée du verrou de réservation (10 min) |
| `PAYMENT_PROVIDER` | simulator | simulateur / orange_money / mtn_momo… |
| `MEDIA_STORAGE` | local | local ou s3 |
| `MEDIA_BASE_URL` | http://localhost:5000/media | URL publique des médias |

### Frontend (`frontend/.env`)

| Variable | Défaut | Description |
|----------|--------|-------------|
| `VITE_API_URL` | http://localhost:5000 | URL du backend (vide = proxy dev) |

---

## 8. Seed — données de démonstration

Le script `backend/scripts/seed.ts` crée :

- **4 comptes** (superadmin, admin, agent, client) — voir §9.
- **1 festival** (Festival des Lumières 2026).
- **4 événements** de démonstration (concert symphonique, afrobeat, théâtre, danse) avec :
  - Images, descriptions, conditions d'accès.
  - 4 catégories de billets (VIP, Or, Argent, Standard).
  - **Plan de salle généré** (~3000+ places numérotées par événement).
- **Assignation** de l'agent au concert symphonique.

Pour ré-exécuter le seed :

```bash
cd backend && npm run seed
```

Le seed est **idempotent** (réutilise les données existantes).

---

## 9. Comptes de démonstration

| Rôle | Email | Mot de passe | Accès |
|------|-------|--------------|-------|
| Super Admin | `superadmin@billetterie.test` | `SuperAdmin123!` | `/admin/login` |
| Admin | `admin@billetterie.test` | `Admin123!` | `/admin/login` |
| Agent | `agent@billetterie.test` | `Agent123!` | `/check-in/login` |
| Client | `client@billetterie.test` | `Client123!` | `/login` |

---

## 10. Les quatre espaces & routes

### Espace public (sans authentification)
- `/` — Accueil (hero, catégories, événements à la une, à venir)
- `/events` — Listing avec filtres (catégorie, ville, prix, dispo) + tri + pagination
- `/events/:id` — Détail (couverture, galerie, vidéo, catégories, bouton achat)
- `/categories` — Catégories visuelles

### Espace acheteur (auth requis)
- `/login`, `/register`, `/forgot-password`, `/reset-password`
- `/dashboard` — Vue d'ensemble (billets, commandes, total dépensé)
- `/tickets` — Mes billets (QR Code + téléchargement PDF)
- `/orders` — Mes commandes
- `/profile` — Profil + changement de mot de passe
- `/events/:id/buy` — **Parcours d'achat** : file d'attente → plan de salle → réservation (compte à rebours) → paiement → confirmation

### Espace admin (auth admin requis)
- `/admin/login` — Connexion (route non visible publiquement)
- `/admin/dashboard` — Stats globales + graphique des ventes
- `/admin/events` — Liste + actions (publier, ouvrir/fermer ventes, à la une)
- `/admin/events/new` et `/admin/events/:id/edit` — Formulaire (infos, médias, catégories)
- `/admin/events/:id/seats` — Plan de salle (génération, blocage de places)
- `/admin/sales` — Ventes + export CSV
- `/admin/agents` — Création + assignation d'agents
- `/admin/analytics` — Statistiques (ventes/heure, par catégorie, taux d'abandon…)
- `/admin/users` — Liste des utilisateurs

### Espace agent (auth agent requis)
- `/check-in/login` — Connexion
- `/check-in/dashboard` — Événements assignés + derniers contrôles
- `/check-in/scanner` — **Scanner QR** (caméra via html5-qrcode + saisie manuelle)
- `/check-in/history` — Historique des contrôles

---

## 11. API REST — endpoints

### Authentification
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/api/auth/register` | Inscription |
| POST | `/api/auth/login` | Connexion |
| POST | `/api/auth/logout` | Déconnexion |
| GET | `/api/auth/me` | Utilisateur courant |
| POST | `/api/auth/forgot-password` | Mot de passe oublié |
| POST | `/api/auth/reset-password` | Réinitialisation |

### Événements publics
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/api/events` | Liste paginée + filtres + tri |
| GET | `/api/events/featured` | Événements à la une |
| GET | `/api/events/upcoming` | Prochains événements |
| GET | `/api/events/categories` | Catégories distinctes |
| GET | `/api/events/:id` | Détail + catégories |
| GET | `/api/events/:id/seats` | Plan de salle |
| GET | `/api/events/:id/categories` | Catégories de l'événement |

### File d'attente & réservation
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/api/queue/join` | Rejoindre la file |
| GET | `/api/queue/position` | Position courante |
| POST | `/api/queue/leave` | Quitter la file |
| POST | `/api/reservations` | Créer une réservation (verrous Redis + TX Mongo) |
| GET | `/api/reservations/:id` | Détail réservation + compte à rebours |
| DELETE | `/api/reservations/:id` | Annuler (libère les places) |

### Paiement & billets
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/api/payments/initiate` | Initier un paiement |
| POST | `/api/payments/confirm` | Confirmer (transaction anti-double-vente) |
| GET | `/api/tickets/my-tickets` | Mes billets |
| GET | `/api/tickets/:id` | Détail d'un billet |
| GET | `/api/tickets/:id/pdf` | Téléchargement PDF du billet |

### Espace acheteur
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/api/me/dashboard` | Tableau de bord |
| GET | `/api/me/orders` | Mes commandes |
| GET | `/api/me/reservations` | Mes réservations |
| PUT | `/api/me/profile` | Modifier le profil |
| PUT | `/api/me/password` | Changer le mot de passe |

### Administration (admin/superadmin)
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/api/admin/dashboard` | Stats globales |
| GET | `/api/admin/analytics` | Analytics filtrables |
| GET/POST | `/api/admin/events` | Liste / Création |
| GET/PUT/DELETE | `/api/admin/events/:id` | Détail / Modification / Annulation |
| POST | `/api/admin/events/:id/media` | Upload média |
| POST | `/api/admin/events/:id/publish` `open-sales` `close-sales` `toggle-featured` | Actions |
| GET/POST | `/api/admin/events/:id/categories` | Catégories |
| PUT/DELETE | `/api/admin/events/:id/categories/:catId` | Modif / Suppression |
| GET/POST | `/api/admin/events/:id/seats` | Plan de salle |
| PATCH | `/api/admin/events/:id/seats/block` | Bloquer/débloquer |
| GET | `/api/admin/sales` `sales/report.csv` | Ventes + CSV |
| GET | `/api/admin/events/:id/report.pdf` | Rapport PDF |
| GET/POST | `/api/admin/agents` | Agents |
| PUT/POST | `/api/admin/agents/:id/assign` `toggle` | Assignation / Activation |
| GET | `/api/admin/users` | Utilisateurs |

### Check-in (agent)
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/api/checkin/events` | Événements assignés |
| GET | `/api/checkin/dashboard` | Dashboard agent |
| GET | `/api/checkin/history` | Historique |
| POST | `/api/checkin/validate` | **Validation atomique** du billet |

---

## 12. Garanties de concurrence (anti-double-vente)

Le système garantit **aucune double vente, aucun billet dupliqué, aucune double validation** (SRS §14.4) via 3 couches :

### Couche 1 — Verrou Redis (`SET NX EX 600`)
Quand un utilisateur réserve une place, le backend acquiert un verrou Redis :
```
SET seat:{seatId} {reservationId} NX EX 600
```
Si le verrou existe déjà (place en cours de réservation par un autre), la requête échoue immédiatement (409 Conflict). Le verrou expire automatiquement après 10 minutes.

### Couche 2 — Transaction MongoDB atomique
La création de réservation + le passage des sièges `available → reserved` se font dans **une transaction MongoDB** avec un `updateMany` conditionnel (`status: 'available'`). Si un autre utilisateur a pris la place entre la vérification et l'update, la transaction échoue.

### Couche 3 — Index unique `{eventId, seatId}` sur `tickets`
Au moment du paiement, la création des billets se fait dans une transaction. L'index unique sur `{eventId, seatId}` garantit que **même si deux paiements passent toutes les autres vérifications, un seul billet peut exister par place**. Le second reçoit une erreur 11000 (DuplicateKey) → 409 Conflict.

### Validation atomique des billets (check-in)
La validation utilise `findOneAndUpdate({ _id, status: 'valid' }, { $set: { status: 'used' }})` dans une transaction. **Deux agents ne peuvent jamais valider le même billet** : la condition `status: 'valid'` échoue pour le second.

### Cohérence Redis vs MongoDB
La cohérence des ventes **ne dépend jamais exclusivement de Redis**. Si Redis redémarre ou perd un verrou, l'état MongoDB reste la source de vérité. Le sweeper de réservations expire les réservations passées et libère les places.

---

## 13. Tests de charge (k6)

Le script `load-tests/k6-script.js` teste les exigences SRS §17 :
- **5000 utilisateurs simultanés** (scenario `browse_load`)
- **50000 tentatives d'achat** (scenario `purchase_load`)
- Vérifie l'**absence de survente** (metric `oversale_blocked`)

### Installation de k6

```bash
# macOS
brew install k6

# Linux (Debian/Ubuntu)
sudo gpg -k && \
  sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69 && \
  echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list && \
  sudo apt update && sudo apt install k6
```

### Lancement

```bash
# Avec 500 VUs (défaut)
k6 run load-tests/k6-script.js

# Avec 5000 VUs (SRS §17)
k6 run -e VUS=5000 load-tests/k6-script.js

# Contre un backend distant
k6 run -e BASE_URL=https://api.votre-domaine.com load-tests/k6-script.js
```

### Métriques attendues
- `purchase_attempts` — nombre total de tentatives
- `successful_purchases` — ventes confirmées
- `oversale_blocked` — tentatives bloquées par les verrous (conflit 409)
- `http_req_duration` p95 < 2000ms
- `errors` rate < 10%

> **Vérification post-test** : `successful_purchases` doit être **≤ au nombre de places disponibles** de l'événement cible. Aucune survente.

---

## 14. Dépannage

### Le backend ne démarre pas : "MongoDB connection error"
- Vérifiez que le Replica Set est initialisé :
  ```bash
  docker compose -f docker-compose.dev.yml logs mongo-init
  ```
- Si non initialisé, forcez-le :
  ```bash
  docker exec -it billetterie-dev-mongo mongosh --eval 'rs.initiate({_id:"rs0", members:[{_id:0, host:"localhost:27017"}]})'
  ```

### Erreur "transactions are not supported by your MongoDB deployment"
→ MongoDB doit être en mode Replica Set. Le `docker-compose.dev.yml` le configure automatiquement.

### Le frontend ne se connecte pas au backend (CORS)
- Vérifiez `CORS_ORIGIN` dans `backend/.env` (doit inclure `http://localhost:5173`).
- En dev, le proxy Vite évite ce problème (le frontend appelle `/api` qui est proxyfié).

### "Redis connection error"
- Vérifiez que Redis tourne : `docker compose -f docker-compose.dev.yml ps`
- `redis-cli ping` doit répondre `PONG`.

### Le scan QR ne fonctionne pas (agent)
- Le navigateur demande l'accès caméra — **acceptez**.
- En HTTP local, certains navigateurs bloquent la caméra. Utilisez `http://localhost:5173` (pas d'IP). En production, **HTTPS est obligatoire** pour la caméra.
- Fallback : saisie manuelle du code billet (`TK-XXXX`).

### Le seed échoue avec "EADDRINUSE"
- Le port 27017/6379 est déjà utilisé par un autre service local. Arrêtez-le ou changez les ports dans le compose.

### Build Docker lent / échec
- Augmentez la RAM allouée à Docker (≥ 4 Go).
- Build backend seul : `docker compose build backend`

---

## 15. Checklist de mise en production

- [ ] **Secrets** : `JWT_SECRET`, `COOKIE_SECRET` générés (≥ 48 octets aléatoires)
- [ ] `NODE_ENV=production`
- [ ] `CORS_ORIGIN` restreint à votre domaine
- [ ] **HTTPS** : placez un reverse proxy (Traefik/Caddy/nginx) devant avec certificat TLS — requis pour la caméra (check-in) et les cookies sécurisés
- [ ] **MongoDB** : 3 nœuds sur des machines distinctes, authentification activée, backups planifiés
- [ ] **Redis** : Sentinel configuré, `requirepass` défini, persistence AOF
- [ ] **Médias** : `MEDIA_STORAGE=s3` avec un bucket privé + CDN (pas de stockage local en prod)
- [ ] **Paiement** : remplacez `PAYMENT_PROVIDER=simulator` par un vrai fournisseur (Orange Money, MTN MoMo, Stripe…) — l'architecture est prête
- [ ] **Rate limiting** : ajustez `RATE_LIMIT_MAX` selon votre trafic
- [ ] **Logs** : centralisez les logs (ELK, Loki…) ; `LOG_LEVEL=info`
- [ ] **Monitoring** : surveillez `/health`, métriques Mongo & Redis
- [ ] **Tests de charge** : exécutez `k6 run -e VUS=5000 load-tests/k6-script.js` avant la mise en ligne
- [ ] **Backups** : `mongodump` quotidien du Replica Set
- [ ] **Comptes** : changez les mots de passe des comptes de démo ou supprimez-les après création du premier superadmin réel

---

## Licence

Projet pédagogique P23 — Plateforme Web de Billetterie pour un Festival Culturel.

---

**Bon déploiement ! 🎉** Pour toute question sur l'architecture ou la personnalisation, consultez d'abord les sections [12](#12-garanties-de-concurrence-anti-double-vente) (concurrence) et [11](#11-api-rest--endpoints) (API).



cd "/home/yann/My Projects/billetterie/backend"
npm run seed
Pour relancer la stack Docker si besoin :
docker compose up -d




| Action | Commande |
|---|---|
| Démarrer | `docker compose up -d` |
| Arrêter | `docker compose stop` |
| Relancer | `docker compose start` |
| Redémarrer | `docker compose restart` |
| Supprimer les conteneurs | `docker compose down` |
| Voir les conteneurs | `docker compose ps` |
| Voir les logs | `docker compose logs -f` |



Docker setup exposes MongoDB on your computer at port 27017.
1. From the project root, check that MongoDB is running:
docker compose ps
If the Mongo containers are stopped, start the stack:
docker compose up -d
2. Open MongoDB Compass and choose New Connection.
3. Paste this connection string:
mongodb://localhost:27017/billetterie?directConnection=true
This connects directly to the Docker MongoDB node from your computer. No username or password is configured in this project’s Docker setup.
4. Click Connect. In the left sidebar, expand the billetterie database to see its collections.
5. Select a collection, then open Documents to browse records or Schema and choose Analyze Schema to see the fields Compass infers from the documents.
The seed creates collections for users, events, seats, reservations, payments, tickets, and other app data. MongoDB is schemaless, so Compass infers the structure from existing documents rather than showing a fixed schema. If billetterie is empty, the seed may not have run against this MongoDB instance.