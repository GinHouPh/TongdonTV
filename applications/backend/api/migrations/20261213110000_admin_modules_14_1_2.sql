CREATE TABLE IF NOT EXISTS security_policies (
  tenant_id uuid PRIMARY KEY DEFAULT '00000000-0000-0000-0000-000000000001',
  mfa_required_for_admins boolean NOT NULL DEFAULT true,
  session_idle_timeout_minutes integer NOT NULL DEFAULT 60,
  max_failed_login_attempts integer NOT NULL DEFAULT 5,
  lockout_duration_minutes integer NOT NULL DEFAULT 15,
  ip_allowlist jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE titles
  ADD COLUMN IF NOT EXISTS genres jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS cast_crew jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS related_title_ids jsonb NOT NULL DEFAULT '[]'::jsonb;
