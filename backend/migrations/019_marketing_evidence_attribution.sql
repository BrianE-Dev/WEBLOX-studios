CREATE TABLE IF NOT EXISTS marketing_lead_evidence (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id bigint NOT NULL REFERENCES marketing_leads(id),
  uploaded_by text NOT NULL REFERENCES accounts(id),
  file_name text NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('image/jpeg','image/png','image/webp','application/pdf')),
  content bytea NOT NULL,
  byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 5242880),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS marketing_lead_evidence_lead_idx ON marketing_lead_evidence(lead_id, created_at DESC);

CREATE TABLE IF NOT EXISTS marketing_lead_disputes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id bigint NOT NULL REFERENCES marketing_leads(id),
  opened_by text NOT NULL REFERENCES accounts(id),
  description text NOT NULL,
  state text NOT NULL DEFAULT 'Open' CHECK (state IN ('Open','Resolved','Rejected')),
  resolution text NOT NULL DEFAULT '',
  resolved_by text REFERENCES accounts(id),
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS marketing_lead_disputes_state_idx ON marketing_lead_disputes(state, created_at DESC);

CREATE TABLE IF NOT EXISTS marketing_lead_ownership_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id bigint NOT NULL REFERENCES marketing_leads(id),
  previous_owner_id text REFERENCES accounts(id),
  new_owner_id text NOT NULL REFERENCES accounts(id),
  changed_by text NOT NULL REFERENCES accounts(id),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS marketing_lead_ownership_history_idx ON marketing_lead_ownership_history(lead_id, created_at DESC);
