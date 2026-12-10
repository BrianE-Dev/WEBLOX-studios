ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_account_type_check;
ALTER TABLE accounts ADD CONSTRAINT accounts_account_type_check
  CHECK (account_type IN ('master_admin', 'admin', 'staff', 'intern', 'marketing_lead', 'marketer'));

ALTER TABLE staff_invitations ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'staff';
ALTER TABLE staff_invitations DROP CONSTRAINT IF EXISTS staff_invitations_account_type_check;
ALTER TABLE staff_invitations ADD CONSTRAINT staff_invitations_account_type_check
  CHECK (account_type IN ('staff', 'marketing_lead', 'marketer'));
ALTER TABLE staff_directory ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'staff';
ALTER TABLE staff_directory DROP CONSTRAINT IF EXISTS staff_directory_account_type_check;
ALTER TABLE staff_directory ADD CONSTRAINT staff_directory_account_type_check
  CHECK (account_type IN ('staff', 'marketing_lead', 'marketer'));

CREATE TABLE IF NOT EXISTS marketing_leads (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_code text UNIQUE,
  owner_id text NOT NULL REFERENCES accounts(id),
  business_name text NOT NULL,
  contact_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  social_url text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  service text NOT NULL,
  opportunity text NOT NULL DEFAULT '',
  estimated_value numeric(14,2),
  source text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Pending Verification' CHECK (status IN ('Pending Verification','Approved','Rejected','Contacted','Engaged','Qualified','Proposal Sent','Negotiation','Won','Lost','Inactive')),
  review_note text NOT NULL DEFAULT '',
  reviewed_by text REFERENCES accounts(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS marketing_leads_owner_created_idx ON marketing_leads(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS marketing_leads_status_created_idx ON marketing_leads(status, created_at DESC);

CREATE TABLE IF NOT EXISTS marketing_lead_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id bigint NOT NULL REFERENCES marketing_leads(id),
  actor_id text NOT NULL REFERENCES accounts(id),
  action text NOT NULL,
  from_status text NOT NULL DEFAULT '',
  to_status text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS marketing_followups (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id bigint NOT NULL REFERENCES marketing_leads(id),
  owner_id text NOT NULL REFERENCES accounts(id),
  due_at timestamptz NOT NULL,
  method text NOT NULL DEFAULT 'Call',
  note text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT 'Scheduled' CHECK (state IN ('Scheduled','Completed','Cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS marketing_followups_due_idx ON marketing_followups(owner_id, due_at) WHERE state = 'Scheduled';
CREATE TABLE IF NOT EXISTS marketing_daily_reports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id text NOT NULL REFERENCES accounts(id),
  report_date date NOT NULL,
  prospects_identified integer NOT NULL DEFAULT 0 CHECK (prospects_identified >= 0),
  outreach integer NOT NULL DEFAULT 0 CHECK (outreach >= 0),
  emails integer NOT NULL DEFAULT 0 CHECK (emails >= 0),
  linkedin integer NOT NULL DEFAULT 0 CHECK (linkedin >= 0),
  responses integer NOT NULL DEFAULT 0 CHECK (responses >= 0),
  followups integer NOT NULL DEFAULT 0 CHECK (followups >= 0),
  meetings integer NOT NULL DEFAULT 0 CHECK (meetings >= 0),
  interested integer NOT NULL DEFAULT 0 CHECK (interested >= 0),
  proposals integer NOT NULL DEFAULT 0 CHECK (proposals >= 0),
  challenges text NOT NULL DEFAULT '',
  priorities text NOT NULL DEFAULT '',
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner_id, report_date)
);
CREATE TABLE IF NOT EXISTS marketing_weekly_reports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  week_start date NOT NULL,
  week_end date NOT NULL,
  team_lead_id text NOT NULL REFERENCES accounts(id),
  observations text NOT NULL DEFAULT '',
  recommendations text NOT NULL DEFAULT '',
  priorities text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT 'Draft' CHECK (state IN ('Draft','Submitted','Approved','Rejected','Revision Requested')),
  review_note text NOT NULL DEFAULT '',
  reviewed_by text REFERENCES accounts(id),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(week_start, team_lead_id)
);
CREATE TABLE IF NOT EXISTS marketing_client_payments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id bigint NOT NULL REFERENCES marketing_leads(id),
  recorded_by text NOT NULL REFERENCES accounts(id),
  reference text NOT NULL UNIQUE,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  vat numeric(14,2) NOT NULL DEFAULT 0 CHECK (vat >= 0 AND vat <= amount),
  currency text NOT NULL DEFAULT 'NGN',
  received_at timestamptz NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS marketing_commissions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  payment_id bigint NOT NULL REFERENCES marketing_client_payments(id),
  beneficiary_id text NOT NULL REFERENCES accounts(id),
  rate numeric(5,4) NOT NULL,
  amount numeric(14,2) NOT NULL,
  state text NOT NULL DEFAULT 'Pending Approval' CHECK (state IN ('Pending Approval','Approved','Paid')),
  approved_by text REFERENCES accounts(id),
  paid_by text REFERENCES accounts(id),
  approved_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(payment_id, beneficiary_id)
);
CREATE TABLE IF NOT EXISTS marketing_audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id text NOT NULL REFERENCES accounts(id),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS marketing_notifications (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recipient_id text NOT NULL REFERENCES accounts(id),
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  entity_type text NOT NULL DEFAULT '',
  entity_id text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX IF NOT EXISTS marketing_notifications_recipient_idx ON marketing_notifications(recipient_id, created_at DESC);
CREATE TABLE IF NOT EXISTS marketing_settings (
  setting_key text PRIMARY KEY,
  setting_value jsonb NOT NULL,
  updated_by text REFERENCES accounts(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS marketing_targets (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  period text NOT NULL CHECK (period IN ('weekly','monthly')),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  metric text NOT NULL CHECK (metric IN ('leads','qualified','proposals','won','outreach')),
  target_value integer NOT NULL CHECK (target_value >= 0),
  account_id text REFERENCES accounts(id),
  created_by text NOT NULL REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS marketing_targets_period_idx ON marketing_targets(starts_on, ends_on, account_id);
INSERT INTO marketing_settings (setting_key, setting_value) VALUES
  ('commission_rates', '{"marketer":0.10,"teamLead":0.02}'::jsonb),
  ('report_correction_hours', '24'::jsonb)
ON CONFLICT (setting_key) DO NOTHING;
