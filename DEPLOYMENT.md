# Billetterie — Production Deployment Guide

This guide takes the application from local development to a real production deployment with **managed/real MongoDB (replica set)** and **real Redis**, and explains **where to obtain every value** in `backend/.env`.

The application is two parts:

| Part | Tech | Production artifact |
|------|------|---------------------|
| `backend/` | Node 20 + Express + TypeScript + Mongoose + ioredis | `dist/` built by `npm run build`, run with `node dist/index.js` |
| `frontend/` | React + Vite | static `dist/` served by nginx, `/api` and `/media` proxied to backend |

Production architecture:

```
Browser ──HTTPS──> Reverse proxy / nginx ──/api──> Backend (Node) ──> MongoDB replica set
                                              │                    └─> Redis
                                              └── static SPA
```

---

## Table of contents

1. [Before you start](#1-before-you-start)
2. [Provision MongoDB (replica set is mandatory)](#2-provision-mongodb-replica-set-is-mandatory)
3. [Provision Redis](#3-provision-redis)
4. [Generate secrets](#4-generate-secrets)
5. [Complete production `.env`](#5-complete-production-env)
6. [How to obtain every variable](#6-how-to-obtain-every-variable)
7. [Deploy the backend](#7-deploy-the-backend)
8. [Deploy the frontend + HTTPS](#8-deploy-the-frontend--https)
9. [Database indexes (CRITICAL)](#9-database-indexes-critical)
10. [Seed / create the first admin](#10-seed--create-the-first-admin)
11. [Verify the deployment](#11-verify-the-deployment)
12. [Backups, monitoring, scaling](#12-backups-monitoring-scaling)
13. [Known caveats in this codebase](#13-known-caveats-in-this-codebase)
14. [Troubleshooting](#14-troubleshooting)
15. [Security checklist](#15-security-checklist)

---

## 1. Before you start

You need:

- A Linux server (Ubuntu 22.04/24.04 recommended) with Docker + Docker Compose v2, **or** Node.js 20 + a process manager.
- A domain name, e.g. `tickets.example.com` (frontend) and optionally `api.example.com` (backend).
- Outbound network access from the backend to MongoDB and Redis.
- **HTTPS.** This is not optional: in production the auth cookie is set with `secure: true` and `sameSite: 'none'` (`backend/src/modules/auth/auth.controller.ts:35-41`), which browsers only send over HTTPS. The check-in camera scanner also requires HTTPS.

Recommended production topology:

- MongoDB: **MongoDB Atlas** (M10+) or a self-hosted 3-node replica set.
- Redis: **Redis Cloud / Upstash / AWS ElastiCache** (standalone endpoint) or self-hosted Redis + Sentinel.
- Backend: Docker container behind a reverse proxy (Caddy/Traefik/nginx).
- Frontend: nginx container serving the built SPA and proxying `/api` + `/media`.

> The repo's `docker-compose.yml` runs self-hosted MongoDB + Redis + Sentinel + both apps. It is fine for a single-server production-like deployment, but for real production prefer managed databases and put TLS in front. Both paths are covered below.

---

## 2. Provision MongoDB (replica set is mandatory)

The backend **requires a replica set** because reservations and payments use multi-document transactions (`backend/src/config/db.ts:7-11`). A standalone `mongod` will fail with *"Transaction numbers are only allowed on a replica set member or mongos"*.

### Option A — MongoDB Atlas (recommended)

1. Create an account at <https://www.mongodb.com/cloud/atlas>.
2. Create a project, then **Build a Database** → choose **M10** or higher for production (M0/free is also a replica set and supports transactions, but is not meant for production traffic).
3. Choose a cloud provider + region **close to your backend server**.
4. **Database Access** → *Add New Database User* → set username/password. Give it `readWrite` on the `billetterie` database (or `Atlas admin` for initial setup). Save the password.
5. **Network Access** → *Add IP Address* → allow your backend server's public IP (or a private peering/VPC endpoint). Do **not** use `0.0.0.0/0` in production.
6. **Connect** → *Drivers* → copy the connection string. It looks like:

   ```
   mongodb+srv://<user>:<password>@cluster0.ab1cd.mongodb.net/?retryWrites=true&w=majority
   ```

7. Insert the database name before the `?` and set `MONGODB_URI`:

   ```
   MONGODB_URI=mongodb+srv://billetterie_user:MyP%40ssw0rd@cluster0.ab1cd.mongodb.net/billetterie?retryWrites=true&w=majority
   MONGODB_DB=billetterie
   ```

   > URL-encode special characters in the password (`@` → `%40`, `:` → `%3A`, `/` → `%2F`, `#` → `%23`, `?` → `%3F`, `&` → `%26`). Use `node -e "console.log(encodeURIComponent('your-password'))"` to encode.

Atlas clusters are replica sets by default, so transactions work out of the box.

### Option B — Self-hosted 3-node replica set

On three servers (or three hosts/VMs), start `mongod` with `--replSet rs0`, then initialize **once** from any node:

```bash
mongosh "mongodb://mongo1:27017" --eval '
rs.initiate({
  _id: "rs0",
  members: [
    { _id: 0, host: "mongo1:27017", priority: 2 },
    { _id: 1, host: "mongo2:27017", priority: 1 },
    { _id: 2, host: "mongo3:27017", priority: 1 }
  ]
})'
```

Connection string:

```
MONGODB_URI=mongodb://billetterie_user:password@mongo1:27017,mongo2:27017,mongo3:27017/billetterie?replicaSet=rs0&authSource=admin&retryWrites=true&w=majority
MONGODB_DB=billetterie
```

Create the database user first (on the primary):

```bash
mongosh "mongodb://mongo1:27017" --eval '
use admin;
db.createUser({
  user: "billetterie_user",
  pwd: "a-strong-password",
  roles: [{ role: "readWrite", db: "billetterie" }]
})'
```

> If you use the repo's `docker-compose.yml`, `docker/mongo-init.js` already initiates `rs0` with `mongo1/mongo2/mongo3` and the compose file sets `MONGODB_URI` for the container. Enable authentication separately for real production.

**Verify a primary is elected:**

```bash
mongosh "$MONGODB_URI" --eval 'rs.status().members.map(m => m.name + " -> " + m.stateStr)'
```

You must see exactly one `PRIMARY`.

---

## 3. Provision Redis

The backend uses Redis for:
- **Seat locks** — `SET seat:{id} {reservationId} NX EX 600` (`backend/src/config/redis.ts:70-78`).
- **Queue** — sorted sets / queue sessions.
- **Rate limiting state** (via `express-rate-limit`, in-process by default).

Redis is not the source of truth for sales (MongoDB is), but losing it mid-sale invalidates active locks and queue positions, so use a persistent managed instance.

### Option A — Managed Redis (recommended)

**Upstash** (<https://upstash.com>):
1. Create a Redis database, choose a region close to the backend.
2. Copy the **TLS** endpoint from the console. It looks like:
   ```
   REDIS_URL=rediss://default:AXxxASQg...@eu1-xxxx.upstash.io:6379
   ```
   (`rediss://` = TLS; ioredis supports it natively.)
3. Leave `REDIS_SENTINEL_ENABLED=false`.

**Redis Cloud** (<https://redis.io/cloud>):
1. Create a database (any size).
2. Copy **Public endpoint** + **password** → `redis://default:<password>@<host>:<port>`, or the TLS endpoint → `rediss://...`.
3. `REDIS_SENTINEL_ENABLED=false`.

**AWS ElastiCache for Redis**:
1. Create a Redis cluster (cluster mode **disabled** for a single primary endpoint).
2. Enable **in-transit encryption** and **AUTH token** for production.
3. Use the **Primary endpoint**:
   ```
   REDIS_URL=rediss://:<auth-token>@my-cluster.xxxxx.use1.cache.amazonaws.com:6379
   ```
   (Empty username before `:` is valid for ElastiCache.)
4. `REDIS_SENTINEL_ENABLED=false`. Put the backend in the same VPC/security group.

### Option B — Self-hosted Redis + Sentinel

Use the repo's `docker/sentinel.conf` as a template. Sentinel watches the master named `mymaster`:

```
port 26379
sentinel monitor mymaster redis-master 6379 2
sentinel down-after-milliseconds mymaster 5000
sentinel failover-timeout mymaster 30000
sentinel parallel-syncs mymaster 1
```

`.env`:

```
REDIS_URL=redis://redis-master:6379
REDIS_SENTINEL_ENABLED=true
REDIS_SENTINEL_HOSTS=sentinel1:26379,sentinel2:26379,sentinel3:26379
REDIS_SENTINEL_NAME=mymaster
```

When `REDIS_SENTINEL_ENABLED=true`, `REDIS_URL` is **ignored** and ioredis connects through the sentinels (`backend/src/config/redis.ts:21-31`). The sentinel host list is `host:port` pairs separated by commas.

> **Important:** the current Sentinel code path does **not** pass a Redis password/sentinel password (`backend/src/config/redis.ts:23-31`). If your Redis requires AUTH, either use the standalone `REDIS_URL` (`redis://:password@host:6379` or `rediss://...`) with `REDIS_SENTINEL_ENABLED=false`, or extend the code to add `password` / `sentinelPassword`. Never expose Redis to the public internet.

**Verify connectivity from the backend host:**

```bash
redis-cli -u "$REDIS_URL" ping    # -> PONG
```

---

## 4. Generate secrets

Generate strong random values for `JWT_SECRET` and `COOKIE_SECRET` (never reuse the defaults):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
# run twice: one value for JWT_SECRET, one for COOKIE_SECRET
```

Or with OpenSSL:

```bash
openssl rand -hex 48
```

Store them in your secret manager / environment, not in git. `backend/.gitignore` already ignores `.env`.

---

## 5. Complete production `.env`

Create `backend/.env` (or inject these as environment variables in your orchestrator). This is a **production template** — replace every `CHANGE_ME`:

```dotenv
# ---------- Server ----------
NODE_ENV=production
PORT=5000
API_PREFIX=/api
# Exact origin(s) of the frontend, comma-separated. No trailing slash.
CORS_ORIGIN=https://tickets.example.com
COOKIE_SECRET=CHANGE_ME_48_BYTES_HEX

# ---------- JWT ----------
JWT_SECRET=CHANGE_ME_ANOTHER_48_BYTES_HEX
JWT_EXPIRES_IN=7d
JWT_REFRESH_EXPIRES_IN=30d

# ---------- MongoDB (replica set required) ----------
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/billetterie?retryWrites=true&w=majority
MONGODB_DB=billetterie

# ---------- Redis ----------
# Managed/TLS example: rediss://default:PASSWORD@host:6379
REDIS_URL=rediss://default:PASSWORD@redis-host:6379
REDIS_SENTINEL_ENABLED=false
REDIS_SENTINEL_HOSTS=sentinel1:26379,sentinel2:26379,sentinel3:26379
REDIS_SENTINEL_NAME=mymaster

# ---------- Reservation lock ----------
RESERVATION_TTL_SECONDS=600

# ---------- Queue ----------
QUEUE_MAX_ACTIVE=200
QUEUE_BATCH_SIZE=20
QUEUE_POLL_INTERVAL_MS=2000

# ---------- Media ----------
# NOTE: only "local" is implemented today. See §13.
MEDIA_STORAGE=local
MEDIA_LOCAL_DIR=/app/uploads
MEDIA_BASE_URL=https://tickets.example.com/media

# S3 (read by config but not yet used by the upload controller — see §13)
S3_ENDPOINT=
S3_BUCKET=
S3_ACCESS_KEY=
S3_SECRET_KEY=
S3_REGION=

# ---------- Payment ----------
# Keep "simulator" until a real provider integration is implemented.
PAYMENT_PROVIDER=simulator
PAYMENT_SIMULATOR_SUCCESS_RATE=1

# ---------- Rate limiting ----------
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=300

# ---------- Logging ----------
LOG_LEVEL=info
```

Frontend build variable (`frontend/.env` or build arg):

```dotenv
# Base origin of the backend WITHOUT /api (the client appends /api itself).
# If you serve the SPA and API on the same domain via nginx, leave this EMPTY.
VITE_API_URL=
```

> `frontend/src/api/client.ts:21` computes `baseURL = (VITE_API_URL || '') + '/api'`. So `VITE_API_URL` must be an **origin only** (`https://api.example.com`) or empty — never include `/api` (see §13).

---

## 6. How to obtain every variable

### Server

| Variable | What it is | How to get / choose the value |
|----------|------------|-------------------------------|
| `NODE_ENV` | Runtime mode | Set to `production`. This flips `secure` cookies, disables Mongoose auto-index, etc. |
| `PORT` | Backend listen port | `5000` (matches Dockerfile/nginx). Change only if you also update the proxy target. |
| `API_PREFIX` | Route prefix | Keep `/api`. The frontend client hardcodes a `/api` suffix. |
| `CORS_ORIGIN` | Allowed browser origins | The **exact** scheme+host+port of your frontend, e.g. `https://tickets.example.com`. Multiple origins: comma-separated, no spaces needed. Must not be `*` because credentials are enabled. |
| `COOKIE_SECRET` | Secret for signed cookies | Generate with `openssl rand -hex 48` (see §4). |

### JWT

| Variable | What it is | How to get / choose the value |
|----------|------------|-------------------------------|
| `JWT_SECRET` | HMAC signing key for access tokens | Generate with `openssl rand -hex 48`. Rotating it logs out all users. |
| `JWT_EXPIRES_IN` | Access token lifetime | `7d`, `12h`, `1h` — any value accepted by `jsonwebtoken` (`ms` format). |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime | `30d`, `7d`. |

### MongoDB

| Variable | What it is | How to get / choose the value |
|----------|------------|-------------------------------|
| `MONGODB_URI` | Full connection string to a **replica set** | From Atlas: *Connect → Drivers*. From self-hosted: `mongodb://user:pass@host1,host2,host3/db?replicaSet=rs0&authSource=admin`. Include `retryWrites=true`. URL-encode the password. |
| `MONGODB_DB` | Database name | `billetterie` (must match the path/db in the URI). |

### Redis

| Variable | What it is | How to get / choose the value |
|----------|------------|-------------------------------|
| `REDIS_URL` | Standalone/TLS Redis URL | From your provider's dashboard. Use `rediss://` for TLS. Format: `redis://[user]:[password]@host:port` or `rediss://...`. Used when Sentinel is disabled. |
| `REDIS_SENTINEL_ENABLED` | Use Sentinel instead of `REDIS_URL` | `true` only for self-hosted Sentinel; `false` for managed Redis. |
| `REDIS_SENTINEL_HOSTS` | Sentinel endpoints | `host:port,host:port,...`, e.g. `sentinel1:26379,sentinel2:26379,sentinel3:26379`. |
| `REDIS_SENTINEL_NAME` | Monitored master name | The `sentinel monitor <name> ...` value, default `mymaster`. |

### Reservation & queue

| Variable | What it is | How to get / choose the value |
|----------|------------|-------------------------------|
| `RESERVATION_TTL_SECONDS` | Seat-lock duration | Business rule; SRS says `600` (10 min). Keep lock ≥ the payment flow duration. |
| `QUEUE_MAX_ACTIVE` | Max users admitted per event queue | Capacity/traffic decision. Start at `200`, raise based on load tests. |
| `QUEUE_BATCH_SIZE` | Users admitted per poll | `20`. Increase if the queue drains too slowly. |
| `QUEUE_POLL_INTERVAL_MS` | Queue admission frequency | `2000` ms. Lower = faster admission, more DB load. |

### Media

| Variable | What it is | How to get / choose the value |
|----------|------------|-------------------------------|
| `MEDIA_STORAGE` | Storage backend label | `local` is the only implemented option today. `s3` is read into config and stored in Mongo, but the uploader still writes to local disk (§13). |
| `MEDIA_LOCAL_DIR` | Local upload directory | Inside Docker: `/app/uploads` (must be a persistent volume). On bare metal: an absolute path like `/var/lib/billetterie/uploads`. |
| `MEDIA_BASE_URL` | Public URL prefix for uploaded files | The public origin that serves `/media`, e.g. `https://tickets.example.com/media`. Files are served by Express at `/media` and proxied by nginx. |
| `S3_ENDPOINT` | S3-compatible endpoint | AWS: leave empty. Cloudflare R2: `https://<accountid>.r2.cloudflarestorage.com`. MinIO: your endpoint. **Not used by the current uploader.** |
| `S3_BUCKET` | Bucket name | Create a bucket in AWS S3 / R2 / MinIO. **Not used by the current uploader.** |
| `S3_ACCESS_KEY` | Access key ID | AWS IAM → *Security credentials* → *Create access key*; or R2 → *Manage R2 API Tokens*; or MinIO console. **Not used yet.** |
| `S3_SECRET_KEY` | Secret access key | Shown once when the access key is created — store it in a secret manager. **Not used yet.** |
| `S3_REGION` | Bucket region | AWS region (e.g. `eu-west-1`); for R2 use `auto`. **Not used yet.** |

### Payment

| Variable | What it is | How to get / choose the value |
|----------|------------|-------------------------------|
| `PAYMENT_PROVIDER` | Default payment backend | `simulator` for the MVP. Real values (`orange_money`, `mtn_momo`, `wave`, `stripe`) are accepted by the API but **not implemented** — `payments.controller.ts:153-155` treats non-simulator as always successful. Do not take real money with this code until the provider is integrated. |
| `PAYMENT_SIMULATOR_SUCCESS_RATE` | Simulated success probability | `1` = always succeed (0–1). Only relevant with `simulator`. |

### Rate limiting & logging

| Variable | What it is | How to get / choose the value |
|----------|------------|-------------------------------|
| `RATE_LIMIT_WINDOW_MS` | Global rate-limit window | `900000` = 15 min. |
| `RATE_LIMIT_MAX` | Max requests per window per IP | `300`. Tune from real traffic/load tests. Note: rate-limit counters are **per process** (in-memory), so with multiple replicas each has its own counter. |
| `LOG_LEVEL` | Winston log level | `info` in production; `debug` only temporarily. |

### Frontend

| Variable | What it is | How to get / choose the value |
|----------|------------|-------------------------------|
| `VITE_API_URL` | Backend origin **without** `/api` | Empty when nginx proxies `/api` on the same domain. Otherwise `https://api.example.com`. Baked in at **build time**. |

---

## 7. Deploy the backend

### Option A — Docker (recommended)

Build and run the backend image:

```bash
cd backend
docker build -t billetterie-backend:latest .
docker run -d --name billetterie-backend \
  --env-file .env \
  -p 5000:5000 \
  -v billetterie-uploads:/app/uploads \
  --restart unless-stopped \
  billetterie-backend:latest
```

- The Dockerfile builds `dist/` and runs `node dist/index.js`.
- `MEDIA_LOCAL_DIR` must be `/app/uploads` in the container and backed by a volume.
- Inject `.env` via `--env-file`, Docker secrets, or your platform's env vars.

If you use the repo's full stack:

```bash
# from the repo root, after creating backend/.env
docker compose up -d --build
docker compose ps
docker compose logs -f backend
```

`docker-compose.yml` overrides `MONGODB_URI`, `REDIS_URL`, and the Sentinel variables to point at its own containers. If you want the compose backend to use **managed** MongoDB/Redis instead, edit those `environment:` overrides (lines ~128-137) or remove them so the values from `backend/.env` are used.

### Option B — Bare metal with systemd

```bash
cd backend
npm ci
npm run build
# .env must exist in /opt/billetterie/backend
```

`/etc/systemd/system/billetterie.service`:

```ini
[Unit]
Description=Billetterie API
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/billetterie/backend
EnvironmentFile=/opt/billetterie/backend/.env
ExecStart=/usr/bin/node dist/index.js
Restart=always
RestartSec=5
User=billetterie
Group=billetterie
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now billetterie
sudo journalctl -u billetterie -f
```

---

## 8. Deploy the frontend + HTTPS

### Build the SPA

Same-origin (SPA and API on `tickets.example.com`, nginx proxies `/api`):

```bash
cd frontend
npm ci
VITE_API_URL= npm run build      # empty -> baseURL becomes "/api"
# dist/ now contains the SPA
```

Separate API domain (`api.example.com`):

```bash
VITE_API_URL=https://api.example.com npm run build
```

### Docker frontend

The repo's `frontend/Dockerfile` builds and serves with nginx. **Build with an empty `VITE_API_URL`** when using its bundled nginx proxy:

```bash
cd frontend
docker build --build-arg VITE_API_URL= -t billetterie-frontend:latest .
docker run -d --name billetterie-frontend -p 8080:80 --restart unless-stopped billetterie-frontend:latest
```

`frontend/nginx.conf` proxies `/api/` and `/media/` to `http://backend:5000`, so the backend must be reachable at hostname `backend` on the same Docker network.

### TLS reverse proxy (Caddy — simplest)

Put Caddy in front of the frontend (and optionally the backend). `Caddyfile`:

```caddyfile
tickets.example.com {
    encode gzip
    reverse_proxy billetterie-frontend:80
}
```

Caddy obtains and renews Let's Encrypt certificates automatically. With this setup:

- `CORS_ORIGIN=https://tickets.example.com`
- `MEDIA_BASE_URL=https://tickets.example.com/media`
- `VITE_API_URL=` (empty)
- The backend is only reachable through the proxy; do not expose port 5000 publicly.

If you expose the API separately:

```caddyfile
api.example.com {
    reverse_proxy billetterie-backend:5000
}
```

Then set `CORS_ORIGIN=https://tickets.example.com` and `VITE_API_URL=https://api.example.com`, and make sure the frontend sends credentials (it does: `withCredentials: true`).

> Nginx alternative: keep `frontend/nginx.conf`, add a TLS server block with your certificates, and set `X-Forwarded-Proto`. The backend already sets `app.set('trust proxy', 1)`.

---

## 9. Database indexes (CRITICAL)

In production `NODE_ENV=production`, Mongoose uses `autoIndex: false` (`backend/src/config/db.ts:21,38`). **Indexes are not created automatically**, including the unique `{ eventId, seatId }` index on `tickets` that is the last line of defense against double-selling (`backend/src/models/Ticket.ts:65-69`).

Run index creation once after the first deploy (and after adding any new index). Create `backend/scripts/sync-indexes.ts`:

```ts
import { connectDB, closeDB } from '../src/config/db.js';
import {
  User, Festival, EventCategory, Event, Seat, Reservation, Payment,
  Ticket, Checkin, QueueSession, MediaAsset, AuditLog, ResaleListing,
} from '../src/models/index.js';
import { logger } from '../src/utils/logger.js';

async function main() {
  await connectDB();
  const models = [
    User, Festival, EventCategory, Event, Seat, Reservation, Payment,
    Ticket, Checkin, QueueSession, MediaAsset, AuditLog, ResaleListing,
  ];
  for (const model of models) {
    await model.syncIndexes();
    logger.info(`Indexes synced: ${model.modelName}`);
  }
  await closeDB();
}

main().catch((err) => {
  logger.error('Index sync failed', { err });
  process.exit(1);
});
```

Run it from a machine that can reach MongoDB (with the production `MONGODB_URI`):

```bash
cd backend
npx tsx scripts/sync-indexes.ts
```

Verify the unique index exists:

```bash
mongosh "$MONGODB_URI" --eval 'db.tickets.getIndexes()'
# must include: { eventId: 1, seatId: 1 } with unique: true
```

> Without this index, the database-level anti-double-sale guarantee is not active.

---

## 10. Seed / create the first admin

The seed script creates demo accounts and demo events. In production you should **not** keep the demo accounts. Two options:

**Option A — Use the seed, then change passwords immediately.** Run it from the host (the runtime image does not include `tsx`):

```bash
cd backend
MONGODB_URI="..." REDIS_URL="..." NODE_ENV=production npm run seed
```

Then log in as `superadmin@billetterie.test` / `SuperAdmin123!` and change the password, or delete the demo users and create real ones through the admin API/UI.

**Option B — Create only the first admin.** Write a one-off script that hashes a password and inserts a `superadmin` user, or register through `/api/auth/register` and promote the user's `role` to `superadmin` in MongoDB:

```bash
mongosh "$MONGODB_URI" --eval '
db.users.updateOne({ email: "you@example.com" }, { $set: { role: "superadmin" } })'
```

Demo credentials from `backend/scripts/seed.ts` (change/remove in production):

| Role | Email | Password |
|------|-------|----------|
| superadmin | `superadmin@billetterie.test` | `SuperAdmin123!` |
| admin | `admin@billetterie.test` | `Admin123!` |
| agent | `agent@billetterie.test` | `Agent123!` |
| customer | `client@billetterie.test` | `Client123!` |

---

## 11. Verify the deployment

```bash
# Backend health (through the proxy and directly)
curl -fsS https://tickets.example.com/health
curl -fsS http://127.0.0.1:5000/health

# API discovery root
curl -fsS https://tickets.example.com/api

# Public events (should return JSON, not HTML)
curl -fsS https://tickets.example.com/api/events | head

# CORS preflight from your frontend origin
curl -i -X OPTIONS https://tickets.example.com/api/auth/login \
  -H "Origin: https://tickets.example.com" \
  -H "Access-Control-Request-Method: POST"
```

Checks:

- `GET /health` returns `{"status":"ok","env":"production"}`.
- Backend logs show `MongoDB connected`, `Redis client ready`, and the background jobs line.
- Log in in the browser; the `token` cookie is set with `Secure; HttpOnly; SameSite=None`.
- Upload an image in the admin UI; it is written under `/app/uploads` and served at `/media/...`.
- Run a test purchase end-to-end (queue → seats → payment → ticket PDF/QR).

---

## 12. Backups, monitoring, scaling

**MongoDB**
- Atlas: enable **Cloud Backup** (continuous or scheduled snapshots).
- Self-hosted: nightly `mongodump` against the replica set, ship to object storage:
  ```bash
  mongodump --uri="$MONGODB_URI" --gzip --archive=/backup/billetterie-$(date +%F).gz
  ```
- Test restores regularly.

**Redis**
- Managed: enable persistence/backups in the provider.
- Self-hosted: `appendonly yes` (the compose file already does this) plus RDB snapshots.

**Monitoring**
- Probe `GET /health` every 30s from an external monitor.
- Alert on: Mongo primary changes, Redis master changes/failovers, HTTP 5xx rate, p95 latency, disk usage (uploads + Mongo data).
- Centralize logs (`LOG_LEVEL=info`); the app logs via Winston to stdout, so use your platform's log driver (Loki, CloudWatch, ELK).

**Scaling**
- Backend is stateless except for local uploads. If you run multiple backend replicas, use **shared/object storage** for media (see §13) or sticky volumes; otherwise uploads land on one replica only.
- Rate limiting is in-process, so each replica enforces its own counters. For global limits, add a Redis-backed store.
- Background jobs (`backend/src/index.ts:59-104`) run in **every** backend instance. Running multiple replicas means multiple reservation sweepers/queue admission loops. They are largely idempotent, but if you scale out, move jobs to a single worker or add a distributed lock.

---

## 13. Known caveats in this codebase

Be aware of these before going live:

1. **S3 media is not implemented.** `MEDIA_STORAGE`, `S3_*` are read into `env`, and `MEDIA_STORAGE` is recorded on each `MediaAsset`, but `media.controller.ts` always uses `multer.diskStorage` and writes to `MEDIA_LOCAL_DIR`. For real production you must either (a) mount a persistent/shared volume and serve it, or (b) implement an S3 upload path in `media.controller.ts` before setting `MEDIA_STORAGE=s3`.

2. **`VITE_API_URL` must not contain `/api`.** The client appends `/api` itself (`frontend/src/api/client.ts:21`). The repo's `docker-compose.yml` passes `VITE_API_URL: /api` as a build arg, which produces `/api/api` requests. Build the frontend with `VITE_API_URL=` (empty) when using the bundled nginx proxy, or change the build arg to your origin without `/api`.

3. **Production indexes are not auto-created.** Run the index sync in §9, or the unique anti-double-sale index will be missing.

4. **Redis Sentinel path has no auth.** If Redis requires a password, use `REDIS_URL` (standalone/TLS) with `REDIS_SENTINEL_ENABLED=false`, or extend `backend/src/config/redis.ts` to pass `password`/`sentinelPassword`.

5. **Payment is a simulator.** Non-simulator providers are accepted by validation but always treated as successful (`payments.controller.ts:153-155`). Do not use with real money until integrated.

6. **Seed runtime.** The production image installs only production dependencies, so `tsx` is unavailable inside the container. Run `npm run seed` / index sync from the host or a build/dev image.

7. **Cookies require HTTPS.** `sameSite: 'none'` + `secure: true` in production means HTTP-only deployments cannot authenticate.

---

## 14. Troubleshooting

| Symptom | Cause / fix |
|---------|-------------|
| `Transaction numbers are only allowed on a replica set member or mongos` | MongoDB is standalone. Deploy/use a replica set (Atlas or `rs.initiate`). |
| `MongoServerSelectionError` / timeout | Wrong `MONGODB_URI`, IP not allow-listed (Atlas Network Access), DNS/SRV blocked, or password not URL-encoded. |
| `Redis client error` / `ECONNREFUSED` | Wrong `REDIS_URL`, TLS required (use `rediss://`), firewall, or Redis requires AUTH. |
| `WRONGPASS` from Redis | Password missing/wrong in the URL; encode special characters. |
| Login works but session is lost on refresh | Cookie not sent: check HTTPS, `CORS_ORIGIN` exact match, `withCredentials: true`, and that the proxy forwards `X-Forwarded-Proto`. |
| CORS error in browser | `CORS_ORIGIN` must exactly match the browser origin (scheme included). Multiple origins are comma-separated. `*` is invalid with credentials. |
| 404 on `/api/api/...` | `VITE_API_URL` includes `/api`. Rebuild with an origin only or empty (see §13.2). |
| Uploaded images 404 in production | `MEDIA_LOCAL_DIR` not persisted, not shared between replicas, or `MEDIA_BASE_URL`/proxy `/media` misconfigured. |
| Duplicate tickets sold | Unique index missing — run §9 and confirm `db.tickets.getIndexes()`. |
| Queue never admits users | Background jobs not running (check logs) or Redis unreachable; verify `QUEUE_POLL_INTERVAL_MS`. |
| Camera scanner blocked | Requires HTTPS in the browser. Serve the SPA over TLS. |
| Container starts then exits | Check `docker logs billetterie-backend`; usually missing/invalid env vars or DB unreachable. |

---

## 15. Security checklist

- [ ] `NODE_ENV=production`
- [ ] `JWT_SECRET` and `COOKIE_SECRET` are unique, random, ≥ 48 bytes; stored in a secret manager
- [ ] `CORS_ORIGIN` restricted to your real frontend origin(s); never `*`
- [ ] HTTPS enforced end-to-end; HTTP redirects to HTTPS; HSTS enabled at the proxy
- [ ] Backend port `5000` not publicly exposed; only the proxy is
- [ ] MongoDB: authentication enabled, network restricted to the backend, `readWrite` least-privilege user, backups enabled, replica set healthy
- [ ] Redis: authentication + TLS where supported, private network only, persistence enabled
- [ ] Unique indexes created (§9), especially `tickets {eventId, seatId}`
- [ ] Demo accounts removed or passwords changed
- [ ] Media stored on persistent/shared storage; uploads scanned/limited (50 MB cap already enforced)
- [ ] Rate limits tuned; consider a shared Redis store for multi-replica deployments
- [ ] Logs centralized; no secrets in logs (the DB URI is masked on connect)
- [ ] `PAYMENT_PROVIDER=simulator` until a real provider is implemented
- [ ] Health checks and alerting configured
- [ ] Load test before launch: `k6 run -e VUS=5000 -e BASE_URL=https://tickets.example.com load-tests/k6-script.js`

---

**Done.** After §9 (indexes) and §11 (verification), the backend is connected to a real MongoDB replica set and real Redis, and the app is reachable over HTTPS.
