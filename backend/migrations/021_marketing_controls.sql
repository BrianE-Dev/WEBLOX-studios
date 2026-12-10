ALTER TABLE marketing_leads
  ADD COLUMN IF NOT EXISTS attribution_started_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS attribution_expires_at timestamptz;

ALTER TABLE marketing_leads
  ALTER COLUMN attribution_expires_at SET DEFAULT (now() + interval '90 days');

UPDATE marketing_leads
SET attribution_started_at = created_at,
    attribution_expires_at = created_at + interval '90 days'
WHERE attribution_expires_at IS NULL;

CREATE INDEX IF NOT EXISTS marketing_leads_attribution_expiry_idx
  ON marketing_leads(attribution_expires_at) WHERE status NOT IN ('Won','Lost','Rejected');

ALTER TABLE marketing_daily_reports
  ADD COLUMN IF NOT EXISTS late_submitted boolean NOT NULL DEFAULT false;

ALTER TABLE marketing_client_payments
  ADD COLUMN IF NOT EXISTS vat_treatment text NOT NULL DEFAULT 'exclude';

ALTER TABLE marketing_client_payments DROP CONSTRAINT IF EXISTS marketing_client_payments_vat_treatment_check;
ALTER TABLE marketing_client_payments ADD CONSTRAINT marketing_client_payments_vat_treatment_check
  CHECK (vat_treatment IN ('exclude','include'));

ALTER TABLE marketing_commissions DROP CONSTRAINT IF EXISTS marketing_commissions_state_check;
ALTER TABLE marketing_commissions ADD CONSTRAINT marketing_commissions_state_check
  CHECK (state IN ('Pending Approval','Approved','Paid','Disputed','Reversed'));

CREATE TABLE IF NOT EXISTS marketing_commission_adjustments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  commission_id bigint NOT NULL REFERENCES marketing_commissions(id),
  actor_id text NOT NULL REFERENCES accounts(id),
  amount_delta numeric(14,2) NOT NULL CHECK (amount_delta <> 0),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS marketing_commission_adjustments_commission_idx
  ON marketing_commission_adjustments(commission_id, created_at DESC);

CREATE TABLE IF NOT EXISTS marketing_commission_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  commission_id bigint NOT NULL REFERENCES marketing_commissions(id),
  actor_id text NOT NULL REFERENCES accounts(id),
  action text NOT NULL,
  from_state text NOT NULL DEFAULT '',
  to_state text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS marketing_commission_events_commission_idx
  ON marketing_commission_events(commission_id, created_at DESC);

INSERT INTO marketing_settings(setting_key, setting_value) VALUES
  ('report_deadline', '"17:00"'::jsonb),
  ('working_days', '[1,2,3,4,5]'::jsonb),
  ('reporting_period', '"daily_and_weekly"'::jsonb),
  ('attribution_validity_days', '90'::jsonb),
  ('attribution_renewal_days', '30'::jsonb),
  ('lead_approval_required', 'true'::jsonb),
  ('vat_treatment', '"exclude"'::jsonb),
  ('commission_approval_required', 'true'::jsonb),
  ('notification_preferences', '{"inApp":true,"email":false}'::jsonb)
ON CONFLICT(setting_key) DO NOTHING;

CREATE UNIQUE INDEX IF NOT EXISTS marketing_notifications_missing_report_unique_idx
  ON marketing_notifications(recipient_id, kind, entity_id)
  WHERE kind = 'daily_report_missing';
