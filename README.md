# EquipRent API

Express + MongoDB REST API for the EquipRent marketplace.

**Live API:** https://equip-rent-server-eight.vercel.app
**Client repo:** https://github.com/YOU/equip-rent-client

## Features
- JWT verification (Better Auth JWKS) with `verifyToken`, `verifyRenter`, `verifyOwner`, `verifyAdmin` middlewares
- Equipment CRUD with ownership checks and admin approval workflow
- Server-side search, filtering, sorting and pagination
- Bookings with server-side pricing, date-based availability and temporary payment hold
- Stripe Checkout, payment confirmation, webhook and admin refunds
- Admin and owner analytics aggregations
- Scheduled booking status updates (node-cron locally, Vercel Cron in production) and completion emails (Nodemailer)

## npm packages
express, cors, mongodb, dotenv, jose, stripe, node-cron, nodemailer

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values
3. `npm run dev`