CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One deal row per site; status tracks user verification
CREATE TABLE IF NOT EXISTS deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE UNIQUE,
  sale_active BOOLEAN NOT NULL DEFAULT false,
  event TEXT,
  start_time TIMESTAMPTZ,
  end_time TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (status IN ('unverified', 'confirmed', 'denied', 'error')),
  error_message TEXT,
  -- preserved across resets so the next scan sees it and is more careful
  denial_notes TEXT,
  scanned_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE deals ADD COLUMN IF NOT EXISTS confidence TEXT
  CHECK (confidence IN ('high', 'medium', 'low'));
ALTER TABLE deals ADD COLUMN IF NOT EXISTS upcoming BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS scan_logs (
  id BIGSERIAL PRIMARY KEY,
  session_id UUID NOT NULL,
  site_id UUID REFERENCES sites(id) ON DELETE SET NULL,
  level TEXT NOT NULL CHECK (level IN ('info', 'warn', 'error')),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS scan_logs_session_id_idx ON scan_logs (session_id);
CREATE INDEX IF NOT EXISTS scan_logs_created_at_idx ON scan_logs (created_at DESC);
