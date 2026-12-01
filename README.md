# TaskSync – Real-Time Project Dashboard

Production-ready collaborative Kanban & Sprint Analytics platform built with **React**, **TypeScript**, **Redux Toolkit (RTK Query)**, **Tailwind CSS**, **Socket.io**, **ApexCharts**, **ExcelJS**, and **Express + SQLite + JWT**.

## Architecture

- **Frontend (`client/`)**:
  - **React 19 + TypeScript + Tailwind CSS v4** responsive workspace (`AppShell`, mobile drawer, accessible modals).
  - **Redux Toolkit & RTK Query** (`apiSlice`, `authSlice`, `socketSlice`, `uiSlice`) with optimistic board mutations (`onQueryStarted` + `updateQueryData` + automatic rollback on failure) and automatic `401` session expiration handling.
  - **Socket.io Live Sync** (`socketClient.ts`) with JWT handshake authentication, live teammate presence indicators (`PresenceAvatars`), live notification center (`NotificationMenu`) & toast stack, exponential-backoff reconnection handling, and automatic RTK Query cache re-synchronization upon reconnect.
  - **ApexCharts Reports** (`AnalyticsPage.tsx`) featuring 7-day throughput area chart, status donut chart, priority bar chart, and stacked team workload chart.
  - **Excel Export** (`exportExcel.ts`) using dynamically imported `exceljs` to generate styled multi-sheet `.xlsx` workbooks (`Tasks` + `Executive Summary`).
  - **JWT Protected Routes & Code Splitting** (`ProtectedRoute.tsx`, `App.tsx`) using `React.lazy` and `Suspense` across routes (`LoginPage`, `BoardPage`, `AnalyticsPage`, `TeamActivityPage`) plus Rollup `manualChunks`.

- **Backend (`server/`)**:
  - **Express + TypeScript** with `helmet`, `cors`, `express-rate-limit`, `zod` validation, and centralized JSON error handling.
  - **SQLite (`node:sqlite`)** with WAL mode, relational foreign keys, automatic schema initialization, and seeded demo workspace (`seed.ts`).
  - **Socket.io Server** (`socketServer.ts`) sharing JWT auth verification, project rooms, multi-tab presence tracking, and real-time event broadcasts (`task:created`, `task:updated`, `task:deleted`, `tasks:reordered`, `notification:created`, `activity:created`).
  - Serves built `client/dist` in production mode (`npm run build && npm run start`).

## Quick Start

### 1. Install Dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Run in Development
```bash
npm run dev
```
- Frontend dev server: `http://localhost:5173` (proxies `/api` and `/socket.io` to `:4000`)
- Backend API + Socket.io server: `http://localhost:4000`

### 3. Production Build & Start
```bash
npm run build
npm run start
```
In production, the Express server serves the compiled API, Socket.io server, and static Vite bundle from `http://localhost:4000`.

### 4. Run Tests & Typechecks
```bash
npm run typecheck
npm run test
```

## Demo Accounts
All seeded accounts use password `Password123!`:
- `alex@tasksync.io` (Engineering Lead)
- `maya@tasksync.io` (Staff Frontend)
- `liam@tasksync.io` (Backend Architect)
- `sofia@tasksync.io` (Product Designer)
