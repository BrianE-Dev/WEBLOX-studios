ALTER TABLE marketing_targets
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'Approved',
  ADD COLUMN IF NOT EXISTS reviewed_by text REFERENCES accounts(id),
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS review_note text NOT NULL DEFAULT '';

ALTER TABLE marketing_targets DROP CONSTRAINT IF EXISTS marketing_targets_approval_status_check;
ALTER TABLE marketing_targets ADD CONSTRAINT marketing_targets_approval_status_check
  CHECK (approval_status IN ('Pending Approval','Approved','Rejected'));

CREATE INDEX IF NOT EXISTS marketing_targets_approval_idx
  ON marketing_targets(approval_status, starts_on DESC);
