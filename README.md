# StickerWall

A chaotic, social, visual archive of street stickers. Users upload stickers; a randomized
hero **Wall** shows overlapping, rotated stickers, and a masonry **feed** below lists the
newest uploads with upvotes and comments.

## Tech Stack

| Layer    | Technology                                              |
| -------- | ------------------------------------------------------- |
| Backend  | Node.js + Express + Prisma ORM + Swagger UI Express     |
| Database | PostgreSQL                                              |
| Storage  | MinIO (S3-compatible), bucket `stickers`, public-read   |
| Auth     | Lightweight JWT (bcrypt password hashing)               |
| Frontend | Vue 3 + Vite                                            |
| DevOps   | Docker Compose (Postgres + MinIO + Backend)             |

### Auth decision

We use **lightweight JWT auth** instead of Keycloak.

- **Why:** For local-first testing and a single backend service, Keycloak adds a heavy
  container, realm import and admin overhead without product benefit at this scale. A small
  JWT layer (signed tokens, bcrypt hashes, `requireAuth`/`requireAdmin` middleware, `user`
  and `admin` roles) covers every requirement (upload protection, owner/admin delete) while
  staying easy to run and reason about.
- A **test user** is seeded directly into PostgreSQL (see below). The middleware is isolated
  in `backend/src/middleware/auth.js`, so swapping in Keycloak later only touches that file.

## Project Structure

```
vibe-code/
├── backend/
│   ├── src/
│   │   ├── index.js              # Express bootstrap + Swagger mount
│   │   ├── env.js                # env loading/validation
│   │   ├── prisma.js             # Prisma client singleton
│   │   ├── minio.js              # MinIO client, bucket bootstrap, URL helpers
│   │   ├── swagger.js            # OpenAPI 3 spec
│   │   ├── middleware/auth.js    # JWT verify, requireAuth, requireAdmin
│   │   ├── lib/randomStickers.js # scalable random query strategy
│   │   └── routes/{auth,stickers}.js
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.js               # seeds test user/admin + seed images
│   │   └── generate-seed-images.js
│   ├── seed-images/              # sample sticker PNGs (committed)
│   ├── Dockerfile
│   └── docker-entrypoint.sh      # migrate deploy -> seed -> start
├── src/                          # Vue 3 frontend
│   ├── api/client.js
│   ├── composables/{useAuth,useStickers}.js
│   └── components/{StickerWall,LoginPanel,StickerFeed,StickerCard,UploadButton}.vue
├── docker-compose.yml
├── .env.example                  # Docker Compose / backend env
└── .env.frontend.example         # Vite frontend env
```

## API Endpoints

| Method | Path                          | Auth        | Description                          |
| ------ | ----------------------------- | ----------- | ------------------------------------ |
| POST   | `/api/auth/register`          | –           | Register, returns JWT                |
| POST   | `/api/auth/login`             | –           | Login (username or email), returns JWT |
| GET    | `/api/auth/me`                | Bearer      | Current user                         |
| POST   | `/api/stickers/upload`        | Bearer      | Upload jpg/png/webp (max 10MB)       |
| GET    | `/api/stickers?limit=&offset=`| –           | List, newest first, paginated        |
| GET    | `/api/stickers/random?count=` | –           | 1–40 random stickers (no full scan)  |
| GET    | `/api/stickers/:id`           | –           | Single sticker (with comments)       |
| DELETE | `/api/stickers/:id`           | owner/admin | Delete from MinIO **and** DB         |
| POST   | `/api/stickers/:id/upvote`    | Bearer      | Toggle upvote                        |
| POST   | `/api/stickers/:id/comments`  | Bearer      | Add comment                          |
| GET    | `/api-docs`                   | –           | Swagger UI                           |

### Random strategy (scalable)

`backend/src/lib/randomStickers.js`:

- **Small dataset (≤ 1000):** `ORDER BY RANDOM()` — cheap and uniform.
- **Large dataset (20k+):** sample distinct random offsets and fetch one row each via the
  primary-key index (`skip`/`take`), then re-fetch by id list. Avoids a full-table sort/scan.

## Prerequisites

- Docker + Docker Compose (for the recommended path)
- Node.js ≥ 20 (only if running services without Docker)

---

## Quick Start (Docker — recommended)

```bash
# 1. Create the env file
cp .env.example .env          # PowerShell: Copy-Item .env.example .env

# 2. Build & start Postgres + MinIO + Backend
docker compose up --build
```

On startup the backend automatically:

1. waits for Postgres to be healthy,
2. runs `prisma migrate deploy`,
3. runs the **idempotent seed** (test user/admin + uploads every image in
   `backend/seed-images/` to MinIO and inserts a `Sticker` row),
4. starts the API.

So the **test system always starts with a filled database and a populated wall**.

Services:

| Service            | URL                                              |
| ------------------ | ------------------------------------------------ |
| Backend API        | http://localhost:4000                            |
| Swagger UI         | http://localhost:4000/api-docs                   |
| MinIO API          | http://localhost:9000                            |
| MinIO Console      | http://localhost:9001 (minioadmin / minioadmin)  |
| PostgreSQL         | localhost:5432 (stickerwall / stickerwall)       |

### Run the frontend

The frontend is a Vite dev server. Two options:

**A) Locally (recommended for development):**

```bash
npm install
# optional: set API URL (defaults to http://localhost:4000)
# Copy-Item .env.frontend.example .env.local
npm run dev
```

Open http://localhost:5173.

**B) In Docker (via the optional `frontend` profile):**

```bash
docker compose --profile frontend up --build
```

---

## Seeded Test Accounts

| Role  | Username   | Password    |
| ----- | ---------- | ----------- |
| user  | `testuser` | `test1234`  |
| admin | `admin`    | `admin1234` |

Override via the `SEED_*` variables in `.env`.

## Test Images

`backend/seed-images/` contains committed PNG stickers used to fill the DB on first seed.
They are generated (copyright-safe) by:

```bash
cd backend
node prisma/generate-seed-images.js
```

Add your own jpg/png/webp files to `backend/seed-images/` and re-seed (on a fresh DB) to
include them.

---

## Running the Backend Without Docker

You still need Postgres and MinIO. The easiest path is to start just those via Docker:

```bash
docker compose up postgres minio
```

Then:

```bash
cd backend
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
npm install
npm run prisma:generate
npm run prisma:deploy         # or: npx prisma migrate dev
npm run seed
npm run dev
```

## Useful Commands

```bash
docker compose up --build           # start everything
docker compose --profile frontend up --build   # incl. frontend container
docker compose down                 # stop
docker compose down -v              # stop + wipe DB/MinIO volumes (fresh seed next time)
docker compose logs -f backend      # follow backend logs

cd backend
npm run seed                        # re-run idempotent seed
npx prisma studio                   # inspect the DB (needs DATABASE_URL)
```

## Notes

- The `stickers` bucket is configured **public-read** so image URLs load directly in the
  browser — ideal for local testing. For production, switch to signed URLs (a helper pattern
  already exists in `backend/src/minio.js`).
- `MINIO_PUBLIC_URL` must be reachable from the **browser** (defaults to `http://localhost:9000`).
- The hero wall re-randomizes on every page reload (`GET /api/stickers/random`).
