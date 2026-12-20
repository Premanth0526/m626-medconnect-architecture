CREATE TABLE IF NOT EXISTS appointments (
  id BIGSERIAL PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  patient_name TEXT NOT NULL,
  clinician_name TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  appointment_type TEXT NOT NULL CHECK (appointment_type IN ('VIDEO', 'IN_PERSON')),
  status TEXT NOT NULL DEFAULT 'CONFIRMED'
    CHECK (status IN ('CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'NO_SHOW', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_clinic_schedule
  ON appointments (clinic_id, scheduled_at);

CREATE TABLE IF NOT EXISTS consultations (
  id BIGSERIAL PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  appointment_id BIGINT NOT NULL REFERENCES appointments(id),
  notes TEXT NOT NULL DEFAULT '',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id BIGSERIAL PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  appointment_id BIGINT NOT NULL REFERENCES appointments(id),
  patient_name TEXT NOT NULL,
  medication TEXT NOT NULL,
  instructions TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Demonstration of PostgreSQL row-level tenant isolation.
-- The API sets app.current_clinic_id for each transaction/session.
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS appointments_tenant_policy ON appointments;
CREATE POLICY appointments_tenant_policy ON appointments
  USING (clinic_id = current_setting('app.current_clinic_id', true))
  WITH CHECK (clinic_id = current_setting('app.current_clinic_id', true));

DROP POLICY IF EXISTS consultations_tenant_policy ON consultations;
CREATE POLICY consultations_tenant_policy ON consultations
  USING (clinic_id = current_setting('app.current_clinic_id', true))
  WITH CHECK (clinic_id = current_setting('app.current_clinic_id', true));

DROP POLICY IF EXISTS prescriptions_tenant_policy ON prescriptions;
CREATE POLICY prescriptions_tenant_policy ON prescriptions
  USING (clinic_id = current_setting('app.current_clinic_id', true))
  WITH CHECK (clinic_id = current_setting('app.current_clinic_id', true));

-- Local demo seed data.
INSERT INTO appointments (clinic_id, patient_name, clinician_name, scheduled_at, appointment_type, status)
SELECT 'clinic-demo', 'Jordan Lee', 'Dr. Taylor', NOW() + INTERVAL '1 day', 'VIDEO', 'CONFIRMED'
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE clinic_id='clinic-demo');
