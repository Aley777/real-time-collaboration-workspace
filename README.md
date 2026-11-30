# CollabSpace — Real-Time Collaboration Workspace

A full-stack team workspace portfolio project using Next.js, NestJS, PostgreSQL, Prisma, Socket.IO and Redis.

## Included
- JWT registration, login and session restoration
- Workspace creation and member management (existing registered accounts)
- Workspace-scoped authorization for REST and WebSocket operations
- Task creation, status and priority management
- Task comments, activity history and in-app notifications
- Socket.IO live task, comment, activity, notification and shared-document events
- PostgreSQL persistence through Prisma
- Redis Pub/Sub adapter for multi-instance Socket.IO deployments
- Docker Compose for PostgreSQL and Redis
- Responsive dashboard UI

## Requirements
- Node.js 20+
- npm
- Docker Desktop

## Start on Windows (PowerShell)

### 1. Start PostgreSQL and Redis
Run from the project root:
```powershell
docker compose up -d
```

### 2. Configure and start the API
```powershell
cd apps/api
Copy-Item .env.example .env
```
Edit `apps/api/.env`; replace `JWT_SECRET` with a random secret of at least 32 characters. Then:
```powershell
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run start:dev
```
API: http://localhost:4000 — health: http://localhost:4000/health

### 3. Start the frontend in a second terminal
```powershell
cd apps/web
Copy-Item .env.example .env.local
npm install
npm run dev
```
Open http://localhost:3000.

## Verify collaboration
1. Register a user and create a workspace.
2. Register a second user in a separate browser/incognito window.
3. Add the second user's registered email from the workspace member panel.
4. Open that workspace in both sessions.
5. Create tasks, change statuses, add comments and save shared notes.
6. Observe updates in the other session.

## Environment variables
API `.env`: `DATABASE_URL`, `JWT_SECRET` (32+ chars), `PORT`, `WEB_ORIGIN`, `REDIS_URL`.
Frontend `.env.local`: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL`.

## Engineering and security notes
- A global JWT guard protects API routes; only register/login are public.
- DTO validation rejects unknown properties.
- Workspace membership is checked before reading or mutating workspace data.
- WebSocket room joins and document writes also validate membership.
- Passwords are stored as bcrypt hashes; Helmet headers and restricted CORS are enabled.
- Sample database credentials are local-development-only.
- Shared notes persist and synchronize in real time using last-write-wins semantics. They are not conflict-free character-level collaborative editing. Yjs + Hocuspocus/y-websocket is the next step for Google-Docs-style concurrent editing.
- Redis is enabled when `REDIS_URL` is configured; without it, Socket.IO runs in single-process mode.
- This is a portfolio MVP, not a production-certified service. Add automated tests, rate limiting, refresh-token rotation, email verification/invitations, backups, observability and deployment secrets management before public deployment.
