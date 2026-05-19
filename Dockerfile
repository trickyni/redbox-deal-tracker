# ── Stage 1: Build frontend ───────────────────────────────────────────────────
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ── Stage 2: Runtime ──────────────────────────────────────────────────────────
FROM node:20-bookworm-slim
WORKDIR /app

# Install backend dependencies
COPY backend/package*.json ./backend/
RUN cd backend && npm ci

# Install Playwright's Chromium browser + all required system libraries
RUN cd backend && npx playwright install --with-deps chromium

# Copy backend source and root-level data files
COPY backend/ ./backend/
COPY initial-website-list.csv .
COPY sale-keywords.txt .

# Copy the built frontend static files from stage 1
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

EXPOSE 3001
CMD ["node", "backend/node_modules/.bin/tsx", "backend/src/index.ts"]
