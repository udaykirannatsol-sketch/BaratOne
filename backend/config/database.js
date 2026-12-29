
const { Pool } = require("pg");

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || "Barathone",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD,
});

let databaseReady = false;

async function initializeDatabase() {
  try {
    // Create users table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        full_name VARCHAR(100) NOT NULL,
        email VARCHAR(254) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    // Add profile columns if they do not exist
    await pool.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS bio TEXT,
      ADD COLUMN IF NOT EXISTS avatar_url TEXT,
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW()
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_hospitals (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        address TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS role VARCHAR(32) NOT NULL DEFAULT 'patient',
      ADD COLUMN IF NOT EXISTS hospital_id BIGINT
    `);

    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'users_healthcare_role_check'
        ) THEN
          ALTER TABLE users
          ADD CONSTRAINT users_healthcare_role_check
          CHECK (role IN (
            'super_admin', 'hospital_admin', 'doctor', 'nurse',
            'receptionist', 'lab_technician', 'pharmacist', 'patient'
          ));
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'users_healthcare_hospital_fkey'
        ) THEN
          ALTER TABLE users
          ADD CONSTRAINT users_healthcare_hospital_fkey
          FOREIGN KEY (hospital_id) REFERENCES healthcare_hospitals(id) ON DELETE RESTRICT;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'users_healthcare_role_hospital_check'
        ) THEN
          ALTER TABLE users
          ADD CONSTRAINT users_healthcare_role_hospital_check
          CHECK (
            (role IN ('super_admin', 'patient') AND hospital_id IS NULL)
            OR (role NOT IN ('super_admin', 'patient') AND hospital_id IS NOT NULL)
          );
        END IF;
      END
      $$;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_invitations (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        email VARCHAR(254) NOT NULL,
        full_name VARCHAR(100) NOT NULL,
        role VARCHAR(32) NOT NULL CHECK (role IN (
          'hospital_admin', 'doctor', 'nurse', 'receptionist',
          'lab_technician', 'pharmacist'
        )),
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE CASCADE,
        invited_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        token_hash CHAR(64) NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        accepted_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS healthcare_invitations_pending_email_idx
      ON healthcare_invitations (LOWER(email), expires_at)
      WHERE accepted_at IS NULL
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_appointments (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE RESTRICT,
        patient_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        doctor_user_id BIGINT REFERENCES users(id) ON DELETE RESTRICT,
        scheduled_at TIMESTAMPTZ NOT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'requested'
          CHECK (status IN ('requested', 'confirmed', 'checked_in', 'completed', 'cancelled')),
        created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS healthcare_appointments_hospital_date_idx
      ON healthcare_appointments (hospital_id, scheduled_at)
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS healthcare_appointments_patient_date_idx
      ON healthcare_appointments (patient_user_id, scheduled_at)
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS healthcare_appointments_doctor_date_idx
      ON healthcare_appointments (doctor_user_id, scheduled_at)
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_patient_access (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        patient_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        clinician_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ,
        UNIQUE (patient_user_id, clinician_user_id)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_patient_records (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        patient_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE RESTRICT,
        created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        record_type VARCHAR(24) NOT NULL CHECK (record_type IN (
          'consultation', 'prescription', 'lab_report', 'nursing_note', 'vital_sign'
        )),
        title VARCHAR(160) NOT NULL,
        payload JSONB NOT NULL DEFAULT '{}'::JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS healthcare_patient_records_patient_date_idx
      ON healthcare_patient_records (patient_user_id, created_at DESC)
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_prescriptions (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE RESTRICT,
        patient_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        doctor_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        medicine_name VARCHAR(160) NOT NULL,
        instructions TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
        status VARCHAR(20) NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'dispensed', 'cancelled')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_pharmacy_transactions (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE RESTRICT,
        prescription_id BIGINT REFERENCES healthcare_prescriptions(id) ON DELETE RESTRICT,
        pharmacist_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        transaction_type VARCHAR(24) NOT NULL
          CHECK (transaction_type IN ('dispense', 'inventory_adjustment')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_care_assignments (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE RESTRICT,
        patient_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        nurse_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        assigned_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (patient_user_id, nurse_user_id)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_care_tasks (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE RESTRICT,
        patient_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        assigned_to BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        title VARCHAR(160) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
        due_at TIMESTAMPTZ,
        completed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_departments (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE CASCADE,
        name VARCHAR(120) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (hospital_id, name)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_beds (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE CASCADE,
        department_id BIGINT REFERENCES healthcare_departments(id) ON DELETE SET NULL,
        bed_label VARCHAR(80) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'available'
          CHECK (status IN ('available', 'occupied', 'maintenance')),
        UNIQUE (hospital_id, bed_label)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_lab_requests (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE RESTRICT,
        patient_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        appointment_id BIGINT REFERENCES healthcare_appointments(id) ON DELETE SET NULL,
        requested_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        assigned_to BIGINT REFERENCES users(id) ON DELETE RESTRICT,
        test_name VARCHAR(160) NOT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'sample_collected', 'processing', 'completed', 'cancelled')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_medicine_inventory (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE RESTRICT,
        name VARCHAR(160) NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
        low_stock_threshold INTEGER NOT NULL DEFAULT 0 CHECK (low_stock_threshold >= 0),
        expires_on DATE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (hospital_id, name)
      )
    `);
    await pool.query(`
      ALTER TABLE healthcare_prescriptions
      ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1
        CHECK (quantity > 0)
    `);
    await pool.query(`
      ALTER TABLE healthcare_pharmacy_transactions
      ADD COLUMN IF NOT EXISTS inventory_item_id BIGINT
        REFERENCES healthcare_medicine_inventory(id) ON DELETE RESTRICT,
      ADD COLUMN IF NOT EXISTS quantity_change INTEGER
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_staff_shifts (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE RESTRICT,
        staff_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        starts_at TIMESTAMPTZ NOT NULL,
        ends_at TIMESTAMPTZ NOT NULL,
        CHECK (ends_at > starts_at)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_doctor_availability (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        hospital_id BIGINT NOT NULL REFERENCES healthcare_hospitals(id) ON DELETE CASCADE,
        doctor_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        starts_at TIMESTAMPTZ NOT NULL,
        ends_at TIMESTAMPTZ NOT NULL,
        available BOOLEAN NOT NULL DEFAULT TRUE,
        CHECK (ends_at > starts_at)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS healthcare_audit_logs (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        actor_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
        hospital_id BIGINT REFERENCES healthcare_hospitals(id) ON DELETE SET NULL,
        patient_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
        action VARCHAR(80) NOT NULL,
        resource_type VARCHAR(40) NOT NULL,
        resource_id BIGINT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS healthcare_audit_logs_hospital_date_idx
      ON healthcare_audit_logs (hospital_id, created_at DESC)
    `);

    databaseReady = true;

    console.log("BARATHONE PostgreSQL Connected Successfully!");
    console.log("Authentication and Healthcare schema ready.");

    return true;
  } catch (error) {
    databaseReady = false;
    console.error("Database Connection Failed:", error.message);
    throw error;
  }
}

module.exports = {
  pool,
  initializeDatabase,
  isDatabaseReady: () => databaseReady,
};
