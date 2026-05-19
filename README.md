# Redbox Deal Reporter

A deal-monitoring tool that scans a curated list of retail websites for active sales and presents them in a live dashboard.

![Stack](https://img.shields.io/badge/stack-React%20%2B%20Node.js%20%2B%20PostgreSQL-blue)

## What it does

- Scans pre-listed retail websites for active sales, discounts, and limited-time offers
- Uses Claude AI (Haiku) to parse page content and extract sale details (event name, start/end dates)
- Presents results in a sortable, filterable spreadsheet with confirm/deny verification
- Exports verified deals to Google Sheets
- Ignores welcome discounts and membership deals — only flags genuine limited-time sales

## Running locally (development)

**Requirements:** Node.js 20+, PostgreSQL

```bash
# Backend
cd backend && npm install && npm start

# Frontend (separate terminal)
cd frontend && npm install && npm run dev
```

Copy `backend/.env.example` to `backend/.env` and fill in your API keys.

## Windows installation (customer demo)

See **[INSTALL.md](INSTALL.md)** for the step-by-step guide.

Requires Docker Desktop. Setup is a one-time process (~10–15 min); afterwards the app starts with a double-click.

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite, TypeScript |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL |
| AI | Anthropic Claude Haiku 4.5 |
| Scraping | Direct fetch → Playwright → Jina AI |
| Export | Google Sheets API |
