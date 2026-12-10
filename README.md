# BuyNox

Online store with product catalog, server-side cart, pay-on-delivery checkout, order tracking, and admin management.

## Requirements

- Node.js 20+
- npm 10+
- PostgreSQL 14+

## Setup

1. Install dependencies:

```sh
npm install
```

2. Create `.env` from `.env.example` and set the values:

- `PORT` (default `3001`)
- `NODE_ENV` (`development` or `production`)
- `DATABASE_URL` (PostgreSQL connection string)
- `TEST_DATABASE_URL` (separate PostgreSQL database used by `npm test`)
- `JWT_SECRET` (required in production)
- `CLIENT_ORIGIN` (frontend origin for CORS, e.g. `http://localhost:5173`)
- `ADMIN_EMAIL` (admin login email created by `db:seed`)
- `ADMIN_PASSWORD` (admin password, at least 8 characters, used by `db:seed`)

3. Create the PostgreSQL databases (example using `createdb`):

```sh
createdb buynox
createdb buynox_test
```

4. Initialize tables and insert seed data (the seeded admin user and 14 products are demo records):

```sh
npm run db:init
npm run db:seed
```

## Running

Development (runs server on port 3001 and Vite client on port 5173 with `/api` proxy):

```sh
npm run dev
```

Production (builds the client and serves both client and API from Express):

```sh
npm run build
npm start
```

Tests (runs Vitest + Supertest against `TEST_DATABASE_URL`):

```sh
npm test
```

## Payment Limitation

Online payment is not implemented. All orders are placed as pay on delivery.

## API Endpoints

Public:
- `GET /api/health`
- `GET /api/products` (`q`, `category`, `minPrice`, `maxPrice`, `sort`, `order`, `page`, `limit`)
- `GET /api/products/:id`
- `GET /api/categories`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`

Authenticated:
- `GET /api/auth/me`
- `GET /api/cart`
- `POST /api/cart/items`
- `PATCH /api/cart/items/:productId`
- `DELETE /api/cart/items/:productId`
- `POST /api/orders`
- `GET /api/orders`
- `GET /api/orders/:id`
- `POST /api/orders/:id/cancel`

Admin:
- `GET /api/admin/products`
- `POST /api/admin/products`
- `PATCH /api/admin/products/:id`
- `DELETE /api/admin/products/:id`
- `GET /api/admin/orders`
- `PATCH /api/admin/orders/:id/status`
- `GET /api/admin/stats`
