# Banking Basic — React + NestJS + SQLite

A **local educational/demo banking app**, not a real banking system. Includes login, dashboard, account balances, deposits, withdrawals, transfers, transaction history, and a small account overview.

## Stack
- Frontend: React + Vite + TypeScript
- Backend: NestJS + TypeScript
- Database: SQLite via Prisma ORM
- Auth: JWT + bcrypt password hashing
- Validation: class-validator DTOs

## Requirements
- Node.js 20+
- npm

## Run locally

### 1) Backend
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run start:dev
```
Backend runs at `http://localhost:3000`.

Seed demo data:
```bash
npm run seed
```
Demo login: `demo@bank.local` / `DemoPass123!`

### 2) Frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the Vite URL shown in the terminal (usually `http://localhost:5173`).

## API summary
- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`
- `GET /accounts`
- `GET /transactions`
- `POST /transactions/deposit`
- `POST /transactions/withdraw`
- `POST /transactions/transfer`

Send `Authorization: Bearer <token>` for protected routes.

## Important limitations
This is a starter project for learning and local demos. It is **not suitable for real customer funds or production banking**. It lacks regulatory controls, KYC/AML, fraud monitoring, rate limiting, MFA, robust audit/ledger reconciliation, operational monitoring, backups, and security review. SQLite is fine for a single-user/local prototype, but use a server database such as PostgreSQL for a multi-user deployed service. Never use real personal or financial data.
