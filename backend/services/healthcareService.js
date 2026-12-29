const crypto = require("crypto");
const { pool } = require("../config/database");
const { HOSPITAL_STAFF_ROLES } = require("../config/healthcareRoles");

class HealthcareServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function assertId(value, label) {
  if (typeof value === "number" && !Number.isSafeInteger(value)) {
    throw new HealthcareServiceError(400, `${label} is invalid.`);
  }
  const id = typeof value === "number" ? String(value) : value;
  if (typeof id !== "string" || !/^[1-9]\d*$/.test(id)) {
    throw new HealthcareServiceError(400, `${label} is invalid.`);
  }
  return id;
}

function assertHospitalId(user) {
  if (!user.hospitalId) {
    throw new HealthcareServiceError(403, "Your account is not assigned to a hospital.");
  }
  return assertId(user.hospitalId, "Hospital");
}

function dateOnly(value, label) {
  if (value === undefined || value === null || value === "") return null;
  const parsed = typeof value === "string" ? new Date(`${value}T00:00:00.000Z`) : null;
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(parsed?.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new HealthcareServiceError(400, `${label} must be a valid date.`);
  }
  return value;
}

function count(value) {
  return Number(value || 0);
}

async function writeAudit(
  client,
  user,
  action,
  resourceType,
  resourceId = null,
  patientId = null,
  hospitalId = user.hospitalId || null
) {
  await client.query(
    `INSERT INTO healthcare_audit_logs
       (actor_user_id, hospital_id, patient_user_id, action, resource_type, resource_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [user.id, hospitalId, patientId, action, resourceType, resourceId]
  );
}

async function withTransaction(operation) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function auditReadRows(user, rows, action, resourceType) {
  if (!rows.length) return;
  await withTransaction(async (client) => {
    for (const row of rows) {
      await client.query(
        `INSERT INTO healthcare_audit_logs
           (actor_user_id, hospital_id, patient_user_id, action, resource_type, resource_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          user.id,
          row.hospitalId || user.hospitalId || null,
          row.patientId || (user.role === "patient" ? user.id : null),
          action,
          resourceType,
          row.id,
        ]
      );
    }
  });
}

async function getDashboardSummary(user) {
  const hospitalId = user.hospitalId ? assertId(user.hospitalId, "Hospital") : null;
  let hospitalName = null;
  let metrics;

  if (user.role === "super_admin") {
    const result = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM healthcare_hospitals) AS hospitals,
        COUNT(*) FILTER (WHERE role = 'doctor') AS doctors,
        COUNT(*) FILTER (WHERE role = 'patient') AS patients,
        COUNT(*) FILTER (WHERE role IN (
          'hospital_admin', 'nurse', 'receptionist', 'lab_technician', 'pharmacist'
        )) AS staff
      FROM users
    `);
    const row = result.rows[0];
    metrics = [
      { key: "hospitals", label: "Hospitals", value: count(row.hospitals) },
      { key: "doctors", label: "Doctors", value: count(row.doctors) },
      { key: "patients", label: "Patients", value: count(row.patients) },
      { key: "staff", label: "Staff", value: count(row.staff) },
    ];
  } else if (user.role === "hospital_admin") {
    const hospitalResult = await pool.query(
      "SELECT name FROM healthcare_hospitals WHERE id = $1",
      [assertHospitalId(user)]
    );
    hospitalName = hospitalResult.rows[0]?.name || null;
    const result = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE hospital_id = $1 AND role = 'doctor') AS doctors,
        (SELECT COUNT(*) FROM users WHERE hospital_id = $1 AND role IN (
          'nurse', 'receptionist', 'lab_technician', 'pharmacist'
        )) AS staff,
        (SELECT COUNT(DISTINCT patient_user_id) FROM healthcare_appointments
          WHERE hospital_id = $1) AS patients,
        (SELECT COUNT(*) FROM healthcare_appointments
          WHERE hospital_id = $1 AND scheduled_at::date = CURRENT_DATE
            AND status <> 'cancelled') AS appointments_today,
        (SELECT COUNT(*) FROM healthcare_departments WHERE hospital_id = $1) AS departments,
        (SELECT COUNT(*) FROM healthcare_beds
          WHERE hospital_id = $1 AND status = 'available') AS beds_available`,
      [hospitalId]
    );
    const row = result.rows[0];
    metrics = [
      { key: "doctors", label: "Doctors", value: count(row.doctors) },
      { key: "staff", label: "Staff", value: count(row.staff) },
      { key: "patients", label: "Patients seen", value: count(row.patients) },
      { key: "appointmentsToday", label: "Appointments today", value: count(row.appointments_today) },
      { key: "departments", label: "Departments", value: count(row.departments) },
      { key: "bedsAvailable", label: "Beds available", value: count(row.beds_available) },
    ];
  } else if (user.role === "doctor") {
    const result = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM healthcare_appointments
          WHERE doctor_user_id = $1 AND scheduled_at::date = CURRENT_DATE
            AND status <> 'cancelled') AS appointments_today,
        (SELECT COUNT(*) FROM healthcare_patient_access
          WHERE clinician_user_id = $1 AND revoked_at IS NULL
            AND (expires_at IS NULL OR expires_at > NOW())) AS authorized_patients,
        (SELECT COUNT(*) FROM healthcare_patient_records
          WHERE created_by = $1 AND record_type = 'consultation') AS consultations,
        (SELECT COUNT(*) FROM healthcare_prescriptions
          WHERE doctor_user_id = $1 AND status = 'pending') AS prescriptions_pending,
        (SELECT COUNT(*) FROM healthcare_lab_requests
          WHERE requested_by = $1 AND status NOT IN ('completed', 'cancelled')) AS lab_requests`,
      [user.id]
    );
    const row = result.rows[0];
    metrics = [
      { key: "appointmentsToday", label: "Today's appointments", value: count(row.appointments_today) },
      { key: "authorizedPatients", label: "Authorized patients", value: count(row.authorized_patients) },
      { key: "consultations", label: "Consultations recorded", value: count(row.consultations) },
      { key: "prescriptionsPending", label: "Open prescriptions", value: count(row.prescriptions_pending) },
      { key: "labRequests", label: "Lab requests", value: count(row.lab_requests) },
    ];
  } else if (user.role === "nurse") {
    const result = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM healthcare_care_assignments
          WHERE nurse_user_id = $1 AND active = TRUE) AS assigned_patients,
        (SELECT COUNT(*) FROM healthcare_care_tasks
          WHERE assigned_to = $1 AND status IN ('pending', 'in_progress')) AS open_tasks,
        (SELECT COUNT(*) FROM healthcare_patient_records
          WHERE created_by = $1 AND record_type = 'vital_sign') AS vital_records,
        (SELECT COUNT(*) FROM healthcare_patient_records
          WHERE created_by = $1 AND record_type = 'nursing_note') AS nursing_notes,
        (SELECT COUNT(*) FROM healthcare_staff_shifts
          WHERE staff_user_id = $1 AND starts_at::date = CURRENT_DATE) AS shifts_today`,
      [user.id]
    );
    const row = result.rows[0];
    metrics = [
      { key: "assignedPatients", label: "Assigned patients", value: count(row.assigned_patients) },
      { key: "openTasks", label: "Open care tasks", value: count(row.open_tasks) },
      { key: "vitalRecords", label: "Vitals recorded", value: count(row.vital_records) },
      { key: "nursingNotes", label: "Nursing notes", value: count(row.nursing_notes) },
      { key: "shiftsToday", label: "Shifts today", value: count(row.shifts_today) },
    ];
  } else if (user.role === "receptionist") {
    const scopedHospitalId = assertHospitalId(user);
    const result = await pool.query(
      `SELECT
        COUNT(*) FILTER (WHERE scheduled_at::date = CURRENT_DATE
          AND status <> 'cancelled') AS appointments_today,
        COUNT(*) FILTER (WHERE scheduled_at::date = CURRENT_DATE
          AND status = 'requested') AS requested,
        COUNT(*) FILTER (WHERE scheduled_at::date = CURRENT_DATE
          AND status = 'confirmed') AS confirmed,
        COUNT(*) FILTER (WHERE scheduled_at::date = CURRENT_DATE
          AND status = 'checked_in') AS checked_in,
        COUNT(DISTINCT doctor_user_id) FILTER (WHERE scheduled_at > NOW()
          AND status IN ('requested', 'confirmed')) AS doctors_booked,
        (SELECT COUNT(*) FROM healthcare_doctor_availability
          WHERE hospital_id = $1 AND available = TRUE
            AND starts_at <= NOW() AND ends_at > NOW()) AS doctors_available
       FROM healthcare_appointments
       WHERE hospital_id = $1`,
      [scopedHospitalId]
    );
    const row = result.rows[0];
    metrics = [
      { key: "appointmentsToday", label: "Appointments today", value: count(row.appointments_today) },
      { key: "requested", label: "Awaiting confirmation", value: count(row.requested) },
      { key: "confirmed", label: "Confirmed", value: count(row.confirmed) },
      { key: "checkedIn", label: "Checked in", value: count(row.checked_in) },
      { key: "doctorsAvailable", label: "Doctors available now", value: count(row.doctors_available) },
    ];
  } else if (user.role === "lab_technician") {
    const result = await pool.query(
      `SELECT
        COUNT(*) FILTER (WHERE status = 'pending') AS pending,
        COUNT(*) FILTER (WHERE status = 'sample_collected') AS samples,
        COUNT(*) FILTER (WHERE status = 'processing') AS processing,
        COUNT(*) FILTER (WHERE status = 'completed') AS completed
       FROM healthcare_lab_requests
       WHERE hospital_id = $1 AND (assigned_to = $2 OR assigned_to IS NULL)`,
      [assertHospitalId(user), user.id]
    );
    const row = result.rows[0];
    metrics = [
      { key: "pending", label: "Pending requests", value: count(row.pending) },
      { key: "samples", label: "Samples collected", value: count(row.samples) },
      { key: "processing", label: "Tests processing", value: count(row.processing) },
      { key: "completed", label: "Completed reports", value: count(row.completed) },
    ];
  } else if (user.role === "pharmacist") {
    const result = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM healthcare_medicine_inventory WHERE hospital_id = $1) AS items,
        (SELECT COUNT(*) FROM healthcare_medicine_inventory
          WHERE hospital_id = $1 AND quantity <= low_stock_threshold) AS low_stock,
        (SELECT COUNT(*) FROM healthcare_medicine_inventory
          WHERE hospital_id = $1 AND expires_on <= CURRENT_DATE + INTERVAL '30 days') AS expiring,
        (SELECT COUNT(*) FROM healthcare_prescriptions
          WHERE hospital_id = $1 AND status = 'pending') AS prescriptions`,
      [assertHospitalId(user)]
    );
    const row = result.rows[0];
    metrics = [
      { key: "items", label: "Medicine inventory", value: count(row.items) },
      { key: "lowStock", label: "Low-stock alerts", value: count(row.low_stock) },
      { key: "expiring", label: "Expiring within 30 days", value: count(row.expiring) },
      { key: "prescriptions", label: "Prescription queue", value: count(row.prescriptions) },
    ];
  } else if (user.role === "patient") {
    const result = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM healthcare_appointments
          WHERE patient_user_id = $1 AND scheduled_at >= NOW()
            AND status <> 'cancelled') AS upcoming_appointments,
        (SELECT COUNT(*) FROM healthcare_appointments
          WHERE patient_user_id = $1) AS appointment_history,
        (SELECT COUNT(*) FROM healthcare_patient_records
          WHERE patient_user_id = $1) AS records,
        (SELECT COUNT(*) FROM healthcare_patient_records
          WHERE patient_user_id = $1 AND record_type = 'prescription') AS prescriptions,
        (SELECT COUNT(*) FROM healthcare_patient_records
          WHERE patient_user_id = $1 AND record_type = 'lab_report') AS lab_reports`,
      [user.id]
    );
    const row = result.rows[0];
    metrics = [
      { key: "upcomingAppointments", label: "Upcoming appointments", value: count(row.upcoming_appointments) },
      { key: "appointmentHistory", label: "Appointment history", value: count(row.appointment_history) },
      { key: "records", label: "Medical records", value: count(row.records) },
      { key: "prescriptions", label: "Prescriptions", value: count(row.prescriptions) },
      { key: "labReports", label: "Lab reports", value: count(row.lab_reports) },
    ];
  } else {
    throw new HealthcareServiceError(403, "Your account has no Healthcare dashboard.");
  }

  if (hospitalId && user.role !== "hospital_admin") {
    const result = await pool.query(
      "SELECT name FROM healthcare_hospitals WHERE id = $1",
      [hospitalId]
    );
    hospitalName = result.rows[0]?.name || null;
  }

  return { role: user.role, hospitalId, hospitalName, metrics };
}

async function createHospital(user, body) {
  if (user.role !== "super_admin") {
    throw new HealthcareServiceError(403, "Only the Super Admin can create hospitals.");
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const address = typeof body.address === "string" ? body.address.trim() : null;
  if (!name || name.length > 150 || (address && address.length > 1000)) {
    throw new HealthcareServiceError(400, "Enter a valid hospital name and address.");
  }

  return withTransaction(async (client) => {
    const result = await client.query(
      `INSERT INTO healthcare_hospitals (name, address)
       VALUES ($1, $2)
       RETURNING id, name, address, created_at AS "createdAt"`,
      [name, address || null]
    );
    await writeAudit(client, user, "hospital.created", "hospital", result.rows[0].id);
    return result.rows[0];
  });
}

async function listHospitals(user) {
  const isPlatformWide = ["super_admin", "patient"].includes(user.role);
  const result = await pool.query(
    `SELECT id, name, address, created_at AS "createdAt"
     FROM healthcare_hospitals
     ${isPlatformWide ? "" : "WHERE id = $1"}
     ORDER BY name`,
    isPlatformWide ? [] : [assertHospitalId(user)]
  );
  return result.rows;
}

async function listDoctors(user, hospitalIdValue) {
  const hospitalId = assertId(hospitalIdValue, "Hospital");
  if (
    !["super_admin", "patient"].includes(user.role) &&
    assertHospitalId(user) !== hospitalId
  ) {
    throw new HealthcareServiceError(403, "You cannot view doctors at this hospital.");
  }
  const result = await pool.query(
    `SELECT id, full_name AS "fullName"
     FROM users
     WHERE hospital_id = $1 AND role = 'doctor'
     ORDER BY full_name`,
    [hospitalId]
  );
  return result.rows;
}

async function listAuditLogs(user) {
  if (!["super_admin", "hospital_admin"].includes(user.role)) {
    throw new HealthcareServiceError(403, "You are not authorized to view audit logs.");
  }
  const values = user.role === "super_admin" ? [] : [assertHospitalId(user)];
  const result = await pool.query(
    `SELECT id, actor_user_id AS "actorUserId",
       patient_user_id AS "patientUserId", action, resource_type AS "resourceType",
       resource_id AS "resourceId", created_at AS "createdAt"
     FROM healthcare_audit_logs
     ${user.role === "super_admin" ? "" : "WHERE hospital_id = $1"}
     ORDER BY created_at DESC
     LIMIT 100`,
    values
  );
  return result.rows;
}

async function createInvitation(user, body) {
  if (!["super_admin", "hospital_admin"].includes(user.role)) {
    throw new HealthcareServiceError(403, "Your role cannot invite Healthcare staff.");
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const role = typeof body.role === "string" ? body.role : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new HealthcareServiceError(400, "Enter a valid staff email address.");
  }
  if (!fullName || fullName.length > 100) {
    throw new HealthcareServiceError(400, "Enter a staff name between 1 and 100 characters.");
  }
  const allowedRoles = user.role === "super_admin"
    ? ["hospital_admin"]
    : HOSPITAL_STAFF_ROLES;
  if (!allowedRoles.includes(role)) {
    throw new HealthcareServiceError(400, "That role cannot be invited.");
  }

  const hospitalId = user.role === "super_admin"
    ? assertId(body.hospitalId, "Hospital")
    : assertHospitalId(user);
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken.toLowerCase()).digest("hex");

  return withTransaction(async (client) => {
    const hospital = await client.query(
      "SELECT id FROM healthcare_hospitals WHERE id = $1",
      [hospitalId]
    );
    if (!hospital.rows[0]) {
      throw new HealthcareServiceError(404, "Hospital not found.");
    }

    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext($1))",
      [`${hospitalId}:${email}`]
    );
    const duplicate = await client.query(
      `SELECT 1 FROM healthcare_invitations
       WHERE LOWER(email) = $1 AND hospital_id = $2
         AND accepted_at IS NULL AND expires_at > NOW()`,
      [email, hospitalId]
    );
    if (duplicate.rows[0]) {
      throw new HealthcareServiceError(409, "A pending invitation already exists for that email.");
    }

    const result = await client.query(
      `INSERT INTO healthcare_invitations
         (email, full_name, role, hospital_id, invited_by, token_hash, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW() + INTERVAL '7 days')
       RETURNING id, email, full_name AS "fullName", role,
         hospital_id AS "hospitalId", expires_at AS "expiresAt"`,
      [email, fullName, role, hospitalId, user.id, tokenHash]
    );
    await writeAudit(client, user, "invitation.created", "invitation", result.rows[0].id);
    const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");
    return {
      invitation: result.rows[0],
      invitationUrl: `${frontendUrl}/?invite=${rawToken}`,
    };
  });
}

async function acceptInvitation(user, rawToken) {
  if (user.role !== "patient") {
    throw new HealthcareServiceError(403, "Only Patient accounts can accept a staff invitation.");
  }
  if (typeof rawToken !== "string" || !/^[a-f0-9]{64}$/i.test(rawToken)) {
    throw new HealthcareServiceError(400, "Invitation link is invalid.");
  }
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

  return withTransaction(async (client) => {
    const invitationResult = await client.query(
      `SELECT id, email, role, hospital_id AS "hospitalId"
       FROM healthcare_invitations
       WHERE token_hash = $1 AND accepted_at IS NULL AND expires_at > NOW()
       FOR UPDATE`,
      [tokenHash]
    );
    const invitation = invitationResult.rows[0];
    if (!invitation) {
      throw new HealthcareServiceError(404, "Invitation is invalid, expired or already used.");
    }
    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new HealthcareServiceError(403, "Sign in with the email address that received this invitation.");
    }

    await client.query(
      `UPDATE users SET role = $1, hospital_id = $2, updated_at = NOW()
       WHERE id = $3`,
      [invitation.role, invitation.hospitalId, user.id]
    );
    await client.query(
      "UPDATE healthcare_invitations SET accepted_at = NOW() WHERE id = $1",
      [invitation.id]
    );
    await writeAudit(
      client,
      user,
      "invitation.accepted",
      "invitation",
      invitation.id,
      user.id,
      invitation.hospitalId
    );

    const result = await client.query(
      `SELECT id, full_name AS "fullName", email, role,
         hospital_id AS "hospitalId"
       FROM users WHERE id = $1`,
      [user.id]
    );
    return result.rows[0];
  });
}

async function listAppointments(user) {
  let query;
  let values;
  if (user.role === "patient") {
    query = `SELECT a.id, a.hospital_id AS "hospitalId",
        a.doctor_user_id AS "doctorId", d.full_name AS "doctorName",
        h.name AS "hospitalName", a.scheduled_at AS "scheduledAt", a.status
      FROM healthcare_appointments a
      JOIN healthcare_hospitals h ON h.id = a.hospital_id
      LEFT JOIN users d ON d.id = a.doctor_user_id
      WHERE a.patient_user_id = $1
      ORDER BY a.scheduled_at DESC
      LIMIT 200`;
    values = [user.id];
  } else if (user.role === "doctor") {
    query = `SELECT a.id, a.hospital_id AS "hospitalId",
        a.patient_user_id AS "patientId", p.full_name AS "patientName",
        h.name AS "hospitalName", a.scheduled_at AS "scheduledAt", a.status
      FROM healthcare_appointments a
      JOIN healthcare_hospitals h ON h.id = a.hospital_id
      JOIN users p ON p.id = a.patient_user_id
      WHERE a.doctor_user_id = $1
      ORDER BY a.scheduled_at DESC
      LIMIT 200`;
    values = [user.id];
  } else if (["hospital_admin", "receptionist"].includes(user.role)) {
    query = `SELECT a.id, a.patient_user_id AS "patientId",
      a.hospital_id AS "hospitalId", p.full_name AS "patientName", a.doctor_user_id AS "doctorId",
        d.full_name AS "doctorName", a.scheduled_at AS "scheduledAt", a.status
      FROM healthcare_appointments a
      JOIN users p ON p.id = a.patient_user_id
      LEFT JOIN users d ON d.id = a.doctor_user_id
      WHERE a.hospital_id = $1
      ORDER BY a.scheduled_at DESC
      LIMIT 200`;
    values = [assertHospitalId(user)];
  } else {
    throw new HealthcareServiceError(403, "Your role cannot view appointment schedules.");
  }
  const result = await pool.query(query, values);
  await auditReadRows(user, result.rows, "appointments.read", "appointment");
  return result.rows;
}

async function listAccessiblePatients(user) {
  let query;
  let values;
  if (user.role === "doctor") {
    query = `SELECT p.id, p.id AS "patientId", p.full_name AS "fullName",
        d.hospital_id AS "hospitalId", h.name AS "hospitalName"
      FROM healthcare_patient_access a
      JOIN users p ON p.id = a.patient_user_id AND p.role = 'patient'
      JOIN users d ON d.id = a.clinician_user_id AND d.role = 'doctor'
      JOIN healthcare_hospitals h ON h.id = d.hospital_id
      WHERE a.clinician_user_id = $1 AND a.revoked_at IS NULL
        AND (a.expires_at IS NULL OR a.expires_at > NOW())
        AND d.hospital_id = $2
      ORDER BY p.full_name
      LIMIT 200`;
    values = [user.id, assertHospitalId(user)];
  } else if (user.role === "nurse") {
    query = `SELECT p.id, p.id AS "patientId", p.full_name AS "fullName",
        c.hospital_id AS "hospitalId", h.name AS "hospitalName"
      FROM healthcare_care_assignments c
      JOIN users p ON p.id = c.patient_user_id AND p.role = 'patient'
      JOIN healthcare_hospitals h ON h.id = c.hospital_id
      WHERE c.nurse_user_id = $1 AND c.active = TRUE AND c.hospital_id = $2
      ORDER BY p.full_name
      LIMIT 200`;
    values = [user.id, assertHospitalId(user)];
  } else {
    throw new HealthcareServiceError(403, "Your role cannot view assigned patients.");
  }
  const result = await pool.query(query, values);
  await auditReadRows(user, result.rows, "authorized_patient_list.read", "patient");
  return result.rows;
}

async function createAppointment(user, body) {
  if (!["patient", "receptionist"].includes(user.role)) {
    throw new HealthcareServiceError(403, "Your role cannot book appointments.");
  }
  const hospitalId = user.role === "patient"
    ? assertId(body.hospitalId, "Hospital")
    : assertHospitalId(user);
  const doctorId = assertId(body.doctorId, "Doctor");
  const scheduledAt = typeof body.scheduledAt === "string" ? new Date(body.scheduledAt) : null;
  if (!scheduledAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
    throw new HealthcareServiceError(400, "Choose a future appointment time.");
  }
  const patientId = user.role === "patient"
    ? user.id
    : assertId(body.patientId, "Patient");

  return withTransaction(async (client) => {
    const [hospital, doctor, patient] = await Promise.all([
      client.query("SELECT id FROM healthcare_hospitals WHERE id = $1", [hospitalId]),
      client.query(
        "SELECT id FROM users WHERE id = $1 AND role = 'doctor' AND hospital_id = $2",
        [doctorId, hospitalId]
      ),
      client.query(
        "SELECT id FROM users WHERE id = $1 AND role = 'patient'",
        [patientId]
      ),
    ]);
    if (!hospital.rows[0]) throw new HealthcareServiceError(404, "Hospital not found.");
    if (!doctor.rows[0]) throw new HealthcareServiceError(404, "Doctor is not assigned to this hospital.");
    if (!patient.rows[0]) throw new HealthcareServiceError(404, "Patient not found.");

    const result = await client.query(
      `INSERT INTO healthcare_appointments
         (hospital_id, patient_user_id, doctor_user_id, scheduled_at, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, hospital_id AS "hospitalId", patient_user_id AS "patientId",
         doctor_user_id AS "doctorId", scheduled_at AS "scheduledAt", status`,
      [hospitalId, patientId, doctorId, scheduledAt.toISOString(), user.id]
    );
    await writeAudit(client, user, "appointment.created", "appointment", result.rows[0].id, patientId);
    return result.rows[0];
  });
}

async function updateAppointmentStatus(user, appointmentIdValue, requestedStatus) {
  const appointmentId = assertId(appointmentIdValue, "Appointment");
  const allowedTransitions = {
    patient: { cancelled: ["requested", "confirmed"] },
    receptionist: {
      confirmed: ["requested"],
      checked_in: ["confirmed"],
      cancelled: ["requested", "confirmed", "checked_in"],
    },
    hospital_admin: {
      confirmed: ["requested"],
      checked_in: ["confirmed"],
      cancelled: ["requested", "confirmed", "checked_in"],
    },
    doctor: {
      completed: ["checked_in"],
      cancelled: ["requested", "confirmed", "checked_in"],
    },
  };
  const allowedFrom = typeof requestedStatus === "string" &&
    Object.prototype.hasOwnProperty.call(allowedTransitions[user.role] || {}, requestedStatus)
    ? allowedTransitions[user.role][requestedStatus]
    : null;
  if (!allowedFrom) {
    throw new HealthcareServiceError(403, "Your role cannot set that appointment status.");
  }

  return withTransaction(async (client) => {
    const result = await client.query(
      `SELECT id, hospital_id AS "hospitalId", patient_user_id AS "patientId",
         doctor_user_id AS "doctorId", status, scheduled_at AS "scheduledAt"
       FROM healthcare_appointments
       WHERE id = $1
       FOR UPDATE`,
      [appointmentId]
    );
    const appointment = result.rows[0];
    if (!appointment) {
      throw new HealthcareServiceError(404, "Appointment not found.");
    }

    if (
      (user.role === "patient" && appointment.patientId !== user.id) ||
      (["receptionist", "hospital_admin"].includes(user.role) &&
        appointment.hospitalId !== assertHospitalId(user)) ||
      (user.role === "doctor" && appointment.doctorId !== user.id)
    ) {
      throw new HealthcareServiceError(403, "You cannot update this appointment.");
    }
    if (
      !allowedFrom.includes(appointment.status) ||
      (user.role === "patient" && new Date(appointment.scheduledAt) <= new Date())
    ) {
      throw new HealthcareServiceError(409, "This appointment can no longer be changed.");
    }

    const updated = await client.query(
      `UPDATE healthcare_appointments
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, hospital_id AS "hospitalId", patient_user_id AS "patientId",
         doctor_user_id AS "doctorId", scheduled_at AS "scheduledAt", status`,
      [requestedStatus, appointmentId]
    );
    await writeAudit(
      client,
      user,
      `appointment.${requestedStatus}`,
      "appointment",
      appointmentId,
      appointment.patientId
    );
    return updated.rows[0];
  });
}

async function getPatientRecords(user, patientIdValue) {
  const patientId = assertId(patientIdValue, "Patient");
  const isOwnRecord = user.role === "patient" && user.id === patientId;
  if (!isOwnRecord && !["doctor", "nurse"].includes(user.role)) {
    throw new HealthcareServiceError(403, "Your role cannot access patient medical records.");
  }

  return withTransaction(async (client) => {
    let authorizedHospitalId = null;
    if (user.role === "doctor" && !isOwnRecord) {
      const access = await client.query(
        `SELECT d.hospital_id AS "hospitalId"
         FROM healthcare_patient_access a
         JOIN users d ON d.id = a.clinician_user_id AND d.role = 'doctor'
         WHERE a.patient_user_id = $1 AND a.clinician_user_id = $2
           AND d.hospital_id = $3 AND a.revoked_at IS NULL
           AND (a.expires_at IS NULL OR a.expires_at > NOW())
         FOR SHARE OF a`,
        [patientId, user.id, assertHospitalId(user)]
      );
      if (!access.rows[0]) {
        throw new HealthcareServiceError(403, "The patient has not authorized access to these records.");
      }
      authorizedHospitalId = access.rows[0].hospitalId;
    } else if (user.role === "nurse" && !isOwnRecord) {
      const access = await client.query(
        `SELECT c.hospital_id AS "hospitalId"
         FROM healthcare_care_assignments c
         JOIN users p ON p.id = c.patient_user_id AND p.role = 'patient'
         JOIN users n ON n.id = c.nurse_user_id AND n.role = 'nurse'
         WHERE c.patient_user_id = $1 AND c.nurse_user_id = $2
           AND c.hospital_id = $3 AND n.hospital_id = c.hospital_id
           AND c.active = TRUE
         FOR SHARE OF c`,
        [patientId, user.id, assertHospitalId(user)]
      );
      if (!access.rows[0]) {
        throw new HealthcareServiceError(403, "This patient is not assigned to your care.");
      }
      authorizedHospitalId = access.rows[0].hospitalId;
    }

    const records = await client.query(
      `SELECT id, hospital_id AS "hospitalId", created_by AS "createdBy",
         record_type AS "recordType", title, payload, created_at AS "createdAt"
       FROM healthcare_patient_records
       WHERE patient_user_id = $1
         AND ($2::BIGINT IS NULL OR hospital_id = $2)
       ORDER BY created_at DESC`,
      [patientId, authorizedHospitalId]
    );
    const hospitalId = records.rows[0]?.hospitalId || user.hospitalId || null;
    await client.query(
      `INSERT INTO healthcare_audit_logs
         (actor_user_id, hospital_id, patient_user_id, action, resource_type)
       VALUES ($1, $2, $3, 'patient_records.read', 'patient_records')`,
      [user.id, hospitalId, patientId]
    );
    return records.rows;
  });
}

async function grantDoctorAccess(user, doctorIdValue) {
  if (user.role !== "patient" || !user.id) {
    throw new HealthcareServiceError(403, "Only the Patient can authorize record access.");
  }
  const doctorId = assertId(doctorIdValue, "Doctor");
  return withTransaction(async (client) => {
    const relationship = await client.query(
      `SELECT d.id, d.hospital_id AS "hospitalId"
       FROM users d
       WHERE d.id = $1 AND d.role = 'doctor'
         AND EXISTS (
           SELECT 1 FROM healthcare_appointments a
           WHERE a.doctor_user_id = d.id AND a.patient_user_id = $2
             AND a.hospital_id = d.hospital_id AND a.status <> 'cancelled'
         )`,
      [doctorId, user.id]
    );
    if (!relationship.rows[0]) {
      throw new HealthcareServiceError(404, "Doctor not found in your appointment history.");
    }
    await client.query(
      `INSERT INTO healthcare_patient_access
         (patient_user_id, clinician_user_id, revoked_at)
       VALUES ($1, $2, NULL)
       ON CONFLICT (patient_user_id, clinician_user_id)
       DO UPDATE SET granted_at = NOW(), expires_at = NULL, revoked_at = NULL`,
      [user.id, doctorId]
    );
    await writeAudit(client, user, "patient_access.granted", "doctor", doctorId, user.id);
    return { doctorId, granted: true };
  });
}

async function listDoctorAccess(user) {
  if (user.role !== "patient") {
    throw new HealthcareServiceError(403, "Only Patients can view their access grants.");
  }
  const result = await pool.query(
    `SELECT a.clinician_user_id AS id, a.clinician_user_id AS "doctorId",
       a.patient_user_id AS "patientId", d.hospital_id AS "hospitalId",
       d.full_name AS "doctorName",
       a.granted_at AS "grantedAt"
     FROM healthcare_patient_access a
     JOIN users d ON d.id = a.clinician_user_id AND d.role = 'doctor'
     WHERE a.patient_user_id = $1 AND a.revoked_at IS NULL
       AND (a.expires_at IS NULL OR a.expires_at > NOW())
     ORDER BY d.full_name
     LIMIT 200`,
    [user.id]
  );
  await auditReadRows(user, result.rows, "patient_access.read", "doctor_access");
  return result.rows;
}

async function revokeDoctorAccess(user, doctorIdValue) {
  if (user.role !== "patient") {
    throw new HealthcareServiceError(403, "Only the Patient can revoke record access.");
  }
  const doctorId = assertId(doctorIdValue, "Doctor");
  return withTransaction(async (client) => {
    await client.query(
      `UPDATE healthcare_patient_access
       SET revoked_at = NOW()
       WHERE patient_user_id = $1 AND clinician_user_id = $2 AND revoked_at IS NULL`,
      [user.id, doctorId]
    );
    await writeAudit(client, user, "patient_access.revoked", "doctor", doctorId, user.id);
    return { doctorId, granted: false };
  });
}

async function createPatientRecord(user, body) {
  const patientId = assertId(body.patientId, "Patient");
  const recordType = typeof body.recordType === "string" ? body.recordType : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const payload = body.payload && typeof body.payload === "object" && !Array.isArray(body.payload)
    ? body.payload
    : {};
  let normalizedPayload = payload;
  const allowedTypes = user.role === "doctor"
    ? ["consultation", "prescription"]
    : user.role === "nurse"
      ? ["nursing_note", "vital_sign"]
      : [];
  if (!allowedTypes.includes(recordType)) {
    throw new HealthcareServiceError(403, "Your role cannot create this record type.");
  }
  if (!title || title.length > 160 || Buffer.byteLength(JSON.stringify(payload), "utf8") > 20000) {
    throw new HealthcareServiceError(400, "Enter a valid title and record payload.");
  }
  if (recordType === "prescription") {
    const medicineName = typeof payload.medicineName === "string" ? payload.medicineName.trim() : "";
    const instructions = typeof payload.instructions === "string" ? payload.instructions.trim() : "";
    const quantity = payload.quantity === undefined ? 1 : payload.quantity;
    if (
      !medicineName ||
      medicineName.length > 160 ||
      !instructions ||
      instructions.length > 4000 ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > 10000
    ) {
      throw new HealthcareServiceError(
        400,
        "A prescription requires a medicineName, instructions, and a quantity from 1 to 10,000."
      );
    }
    normalizedPayload = { medicineName, instructions, quantity };
  }

  return withTransaction(async (client) => {
    const accessQuery = user.role === "doctor"
      ? `SELECT d.hospital_id AS "hospitalId" FROM healthcare_patient_access a
         JOIN users d ON d.id = a.clinician_user_id
         WHERE a.patient_user_id = $1 AND a.clinician_user_id = $2
           AND a.revoked_at IS NULL AND (a.expires_at IS NULL OR a.expires_at > NOW())
           AND d.role = 'doctor' AND d.hospital_id = $3
         FOR SHARE OF a`
      : `SELECT c.hospital_id AS "hospitalId" FROM healthcare_care_assignments c
         JOIN users p ON p.id = c.patient_user_id
         WHERE c.patient_user_id = $1 AND c.nurse_user_id = $2 AND c.active = TRUE
           AND c.hospital_id = $3 AND p.role = 'patient'
         FOR SHARE OF c`;
    const access = await client.query(accessQuery, [
      patientId,
      user.id,
      assertHospitalId(user),
    ]);
    if (!access.rows[0]) {
      throw new HealthcareServiceError(403, "You are not authorized to update this patient's record.");
    }
    let prescriptionId = null;
    if (recordType === "prescription") {
      const prescription = await client.query(
        `INSERT INTO healthcare_prescriptions
           (hospital_id, patient_user_id, doctor_user_id, medicine_name, instructions, quantity)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [
          access.rows[0].hospitalId,
          patientId,
          user.id,
          normalizedPayload.medicineName,
          normalizedPayload.instructions,
          normalizedPayload.quantity,
        ]
      );
      prescriptionId = prescription.rows[0].id;
    }
    const result = await client.query(
      `INSERT INTO healthcare_patient_records
         (patient_user_id, hospital_id, created_by, record_type, title, payload)
       VALUES ($1, $2, $3, $4, $5, $6::JSONB)
       RETURNING id, hospital_id AS "hospitalId", created_by AS "createdBy",
         record_type AS "recordType", title, payload, created_at AS "createdAt"`,
      [patientId, access.rows[0].hospitalId, user.id, recordType, title, JSON.stringify(normalizedPayload)]
    );
    await writeAudit(
      client,
      user,
      "patient_record.created",
      "patient_record",
      result.rows[0].id,
      patientId
    );
    if (prescriptionId) {
      await writeAudit(
        client,
        user,
        "prescription.created",
        "prescription",
        prescriptionId,
        patientId
      );
    }
    return result.rows[0];
  });
}

async function listPrescriptions(user) {
  let query;
  let values;
  if (user.role === "patient") {
    query = `SELECT p.id, p.patient_user_id AS "patientId",
        p.hospital_id AS "hospitalId", p.medicine_name AS "medicineName",
        p.instructions, p.quantity, p.status, p.created_at AS "createdAt",
        d.full_name AS "doctorName"
      FROM healthcare_prescriptions p
      JOIN users d ON d.id = p.doctor_user_id
      WHERE p.patient_user_id = $1
      ORDER BY p.created_at DESC
      LIMIT 200`;
    values = [user.id];
  } else if (user.role === "doctor") {
    query = `SELECT p.id, p.patient_user_id AS "patientId",
        p.hospital_id AS "hospitalId",
        u.full_name AS "patientName", p.medicine_name AS "medicineName",
        p.instructions, p.quantity, p.status, p.created_at AS "createdAt"
      FROM healthcare_prescriptions p
      JOIN users u ON u.id = p.patient_user_id
      WHERE p.doctor_user_id = $1
      ORDER BY p.created_at DESC
      LIMIT 200`;
    values = [user.id];
  } else if (user.role === "pharmacist") {
    query = `SELECT p.id, p.patient_user_id AS "patientId",
        p.hospital_id AS "hospitalId",
        u.full_name AS "patientName", p.medicine_name AS "medicineName",
        p.instructions, p.quantity, p.status, p.created_at AS "createdAt"
      FROM healthcare_prescriptions p
      JOIN users u ON u.id = p.patient_user_id
      WHERE p.hospital_id = $1 AND p.status = 'pending'
      ORDER BY p.created_at
      LIMIT 200`;
    values = [assertHospitalId(user)];
  } else {
    throw new HealthcareServiceError(403, "Your role cannot view prescriptions.");
  }
  const result = await pool.query(query, values);
  await auditReadRows(user, result.rows, "prescriptions.read", "prescription");
  return result.rows;
}

async function listInventory(user) {
  if (user.role !== "pharmacist") {
    throw new HealthcareServiceError(403, "Only Pharmacists can view medicine inventory.");
  }
  const result = await pool.query(
    `SELECT id, name, quantity, low_stock_threshold AS "lowStockThreshold",
        expires_on AS "expiresOn",
        (expires_on <= CURRENT_DATE + INTERVAL '30 days') AS "expiresSoon",
        updated_at AS "updatedAt"
     FROM healthcare_medicine_inventory
     WHERE hospital_id = $1
     ORDER BY name
     LIMIT 500`,
    [assertHospitalId(user)]
  );
  return result.rows;
}

async function createInventoryItem(user, body) {
  if (user.role !== "pharmacist") {
    throw new HealthcareServiceError(403, "Only Pharmacists can manage medicine inventory.");
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const quantity = body.quantity;
  const lowStockThreshold = body.lowStockThreshold;
  const expiresOn = dateOnly(body.expiresOn, "Expiry date");
  if (
    !name ||
    name.length > 160 ||
    !Number.isSafeInteger(quantity) ||
    quantity < 0 ||
    quantity > 10000000 ||
    !Number.isSafeInteger(lowStockThreshold) ||
    lowStockThreshold < 0 ||
    lowStockThreshold > 10000000
  ) {
    throw new HealthcareServiceError(400, "Enter a valid medicine name, quantity, and low-stock threshold.");
  }
  try {
    return await withTransaction(async (client) => {
      const result = await client.query(
        `INSERT INTO healthcare_medicine_inventory
           (hospital_id, name, quantity, low_stock_threshold, expires_on)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, quantity, low_stock_threshold AS "lowStockThreshold",
           expires_on AS "expiresOn", updated_at AS "updatedAt"`,
        [assertHospitalId(user), name, quantity, lowStockThreshold, expiresOn]
      );
      await writeAudit(client, user, "inventory.created", "medicine_inventory", result.rows[0].id);
      return result.rows[0];
    });
  } catch (error) {
    if (error.code === "23505") {
      throw new HealthcareServiceError(409, "This medicine is already in your hospital inventory.");
    }
    throw error;
  }
}

async function adjustInventory(user, itemIdValue, body) {
  if (user.role !== "pharmacist") {
    throw new HealthcareServiceError(403, "Only Pharmacists can manage medicine inventory.");
  }
  const itemId = assertId(itemIdValue, "Inventory item");
  const quantityChange = body.quantityChange;
  if (!Number.isSafeInteger(quantityChange) || quantityChange === 0 || Math.abs(quantityChange) > 10000000) {
    throw new HealthcareServiceError(400, "Enter a non-zero whole-number stock adjustment.");
  }
  return withTransaction(async (client) => {
    const hospitalId = assertHospitalId(user);
    const locked = await client.query(
      `SELECT quantity FROM healthcare_medicine_inventory
       WHERE id = $1 AND hospital_id = $2
       FOR UPDATE`,
      [itemId, hospitalId]
    );
    if (!locked.rows[0]) {
      throw new HealthcareServiceError(404, "Inventory item was not found.");
    }
    const nextQuantity = locked.rows[0].quantity + quantityChange;
    if (nextQuantity < 0) {
      throw new HealthcareServiceError(409, "Stock adjustment cannot reduce inventory below zero.");
    }
    await client.query(
      `UPDATE healthcare_medicine_inventory
       SET quantity = $1, updated_at = NOW()
       WHERE id = $2 AND hospital_id = $3`,
      [nextQuantity, itemId, hospitalId]
    );
    await client.query(
      `INSERT INTO healthcare_pharmacy_transactions
         (hospital_id, pharmacist_user_id, transaction_type, inventory_item_id, quantity_change)
       VALUES ($1, $2, 'inventory_adjustment', $3, $4)`,
      [hospitalId, user.id, itemId, quantityChange]
    );
    await writeAudit(client, user, "inventory.adjusted", "medicine_inventory", itemId);
    return { id: itemId, quantity: nextQuantity };
  });
}

async function dispensePrescription(user, prescriptionIdValue) {
  if (user.role !== "pharmacist") {
    throw new HealthcareServiceError(403, "Only Pharmacists can dispense prescriptions.");
  }
  const prescriptionId = assertId(prescriptionIdValue, "Prescription");
  return withTransaction(async (client) => {
    const hospitalId = assertHospitalId(user);
    const prescriptionResult = await client.query(
      `SELECT id, patient_user_id AS "patientId", medicine_name AS "medicineName",
          quantity, status
       FROM healthcare_prescriptions
       WHERE id = $1 AND hospital_id = $2
       FOR UPDATE`,
      [prescriptionId, hospitalId]
    );
    const prescription = prescriptionResult.rows[0];
    if (!prescription) {
      throw new HealthcareServiceError(404, "Prescription was not found.");
    }
    if (prescription.status !== "pending") {
      throw new HealthcareServiceError(409, "This prescription is no longer pending.");
    }

    const inventoryResult = await client.query(
      `SELECT id, quantity, (expires_on <= CURRENT_DATE) AS expired
       FROM healthcare_medicine_inventory
       WHERE hospital_id = $1 AND name = $2
       FOR UPDATE`,
      [hospitalId, prescription.medicineName]
    );
    const item = inventoryResult.rows[0];
    if (!item) {
      throw new HealthcareServiceError(409, "Add this exact medicine name to inventory before dispensing.");
    }
    if (item.expired) {
      throw new HealthcareServiceError(409, "Expired medicine cannot be dispensed.");
    }
    if (item.quantity < prescription.quantity) {
      throw new HealthcareServiceError(409, "Insufficient stock to dispense this prescription.");
    }

    await client.query(
      `UPDATE healthcare_medicine_inventory
       SET quantity = quantity - $1, updated_at = NOW()
       WHERE id = $2 AND hospital_id = $3`,
      [prescription.quantity, item.id, hospitalId]
    );
    const updated = await client.query(
      `UPDATE healthcare_prescriptions
       SET status = 'dispensed', updated_at = NOW()
       WHERE id = $1
       RETURNING id, status, medicine_name AS "medicineName", quantity`,
      [prescriptionId]
    );
    await client.query(
      `INSERT INTO healthcare_pharmacy_transactions
         (hospital_id, prescription_id, pharmacist_user_id, transaction_type,
          inventory_item_id, quantity_change)
       VALUES ($1, $2, $3, 'dispense', $4, $5)`,
      [hospitalId, prescriptionId, user.id, item.id, -prescription.quantity]
    );
    await writeAudit(
      client,
      user,
      "prescription.dispensed",
      "prescription",
      prescriptionId,
      prescription.patientId
    );
    await writeAudit(client, user, "inventory.dispensed", "medicine_inventory", item.id);
    return updated.rows[0];
  });
}

async function createLabRequest(user, body) {
  if (user.role !== "doctor") {
    throw new HealthcareServiceError(403, "Only Doctors can request laboratory tests.");
  }
  const patientId = assertId(body.patientId, "Patient");
  const testName = typeof body.testName === "string" ? body.testName.trim() : "";
  if (!testName || testName.length > 160) {
    throw new HealthcareServiceError(400, "Enter a test name up to 160 characters.");
  }
  const appointmentId = body.appointmentId
    ? assertId(body.appointmentId, "Appointment")
    : null;

  return withTransaction(async (client) => {
    const hospitalId = assertHospitalId(user);
    const access = await client.query(
      `SELECT 1 FROM healthcare_patient_access a
       JOIN users d ON d.id = a.clinician_user_id AND d.role = 'doctor'
       JOIN users p ON p.id = a.patient_user_id AND p.role = 'patient'
       WHERE a.patient_user_id = $1 AND a.clinician_user_id = $2
         AND d.hospital_id = $3 AND a.revoked_at IS NULL
         AND (a.expires_at IS NULL OR a.expires_at > NOW())
       FOR SHARE OF a`,
      [patientId, user.id, hospitalId]
    );
    if (!access.rows[0]) {
      throw new HealthcareServiceError(403, "You are not authorized to request tests for this patient.");
    }

    if (appointmentId) {
      const appointment = await client.query(
        `SELECT 1 FROM healthcare_appointments
         WHERE id = $1 AND doctor_user_id = $2 AND patient_user_id = $3
           AND hospital_id = $4 AND status <> 'cancelled'`,
        [appointmentId, user.id, patientId, hospitalId]
      );
      if (!appointment.rows[0]) {
        throw new HealthcareServiceError(404, "Appointment not found for this patient.");
      }
    }

    const result = await client.query(
      `INSERT INTO healthcare_lab_requests
         (hospital_id, patient_user_id, appointment_id, requested_by, test_name)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, patient_user_id AS "patientId", test_name AS "testName",
         status, created_at AS "createdAt"`,
      [hospitalId, patientId, appointmentId, user.id, testName]
    );
    await writeAudit(
      client,
      user,
      "lab_request.created",
      "lab_request",
      result.rows[0].id,
      patientId
    );
    return result.rows[0];
  });
}

async function listLabRequests(user) {
  let query;
  let values;
  if (user.role === "lab_technician") {
    query = `SELECT r.id, r.patient_user_id AS "patientId",
        r.hospital_id AS "hospitalId",
        p.full_name AS "patientName", r.test_name AS "testName", r.status,
        r.created_at AS "createdAt"
      FROM healthcare_lab_requests r
      JOIN users p ON p.id = r.patient_user_id
      WHERE r.hospital_id = $1 AND (r.assigned_to = $2 OR r.assigned_to IS NULL)
        AND r.status <> 'cancelled'
      ORDER BY r.created_at
      LIMIT 200`;
    values = [assertHospitalId(user), user.id];
  } else if (user.role === "doctor") {
    query = `SELECT r.id, r.patient_user_id AS "patientId",
        r.hospital_id AS "hospitalId",
        r.test_name AS "testName", r.status, r.created_at AS "createdAt"
      FROM healthcare_lab_requests r
      WHERE r.requested_by = $1
      ORDER BY r.created_at DESC
      LIMIT 200`;
    values = [user.id];
  } else if (user.role === "patient") {
    query = `SELECT id, patient_user_id AS "patientId",
        hospital_id AS "hospitalId", test_name AS "testName", status,
        created_at AS "createdAt"
      FROM healthcare_lab_requests
      WHERE patient_user_id = $1
      ORDER BY created_at DESC
      LIMIT 200`;
    values = [user.id];
  } else {
    throw new HealthcareServiceError(403, "Your role cannot view laboratory requests.");
  }
  const result = await pool.query(query, values);
  await auditReadRows(user, result.rows, "lab_requests.read", "lab_request");
  return result.rows;
}

async function updateLabRequestStatus(user, requestIdValue, body) {
  if (user.role !== "lab_technician") {
    throw new HealthcareServiceError(403, "Only Lab Technicians can process laboratory requests.");
  }
  const requestId = assertId(requestIdValue, "Lab request");
  const status = body.status;
  const allowedFrom = {
    sample_collected: ["pending"],
    processing: ["sample_collected"],
    completed: ["processing"],
  };
  if (
    typeof status !== "string" ||
    !Object.prototype.hasOwnProperty.call(allowedFrom, status)
  ) {
    throw new HealthcareServiceError(400, "Choose a valid next laboratory status.");
  }

  let reportTitle = "";
  let reportPayload = {};
  if (status === "completed") {
    reportTitle = typeof body.reportTitle === "string" ? body.reportTitle.trim() : "";
    reportPayload = body.reportPayload && typeof body.reportPayload === "object" &&
      !Array.isArray(body.reportPayload)
      ? body.reportPayload
      : {};
    if (
      !reportTitle ||
      reportTitle.length > 160 ||
      Object.keys(reportPayload).length === 0 ||
      Buffer.byteLength(JSON.stringify(reportPayload), "utf8") > 20000
    ) {
      throw new HealthcareServiceError(400, "A completed test requires a valid report title and report payload.");
    }
  }

  return withTransaction(async (client) => {
    const result = await client.query(
      `SELECT id, hospital_id AS "hospitalId", patient_user_id AS "patientId",
         assigned_to AS "assignedTo", test_name AS "testName", status
       FROM healthcare_lab_requests
       WHERE id = $1 AND hospital_id = $2 AND status <> 'cancelled'
       FOR UPDATE`,
      [requestId, assertHospitalId(user)]
    );
    const request = result.rows[0];
    if (!request) {
      throw new HealthcareServiceError(404, "Laboratory request not found.");
    }
    if (request.assignedTo && request.assignedTo !== user.id) {
      throw new HealthcareServiceError(403, "This request is assigned to another technician.");
    }
    if (!allowedFrom[status].includes(request.status)) {
      throw new HealthcareServiceError(409, "This laboratory request cannot move to that status.");
    }

    let reportRecordId = null;
    if (status === "completed") {
      const report = await client.query(
        `INSERT INTO healthcare_patient_records
           (patient_user_id, hospital_id, created_by, record_type, title, payload)
         VALUES ($1, $2, $3, 'lab_report', $4, $5::JSONB)
         RETURNING id`,
        [
          request.patientId,
          request.hospitalId,
          user.id,
          reportTitle,
          JSON.stringify(reportPayload),
        ]
      );
      reportRecordId = report.rows[0].id;
    }

    const updated = await client.query(
      `UPDATE healthcare_lab_requests
       SET status = $1, assigned_to = COALESCE(assigned_to, $2), updated_at = NOW()
       WHERE id = $3
       RETURNING id, patient_user_id AS "patientId",
         test_name AS "testName", status, created_at AS "createdAt"`,
      [status, user.id, requestId]
    );
    await writeAudit(
      client,
      user,
      `lab_request.${status}`,
      "lab_request",
      requestId,
      request.patientId
    );
    if (status === "completed") {
      await writeAudit(
        client,
        user,
        "patient_record.created",
        "lab_report",
        reportRecordId,
        request.patientId
      );
    }
    return updated.rows[0];
  });
}

module.exports = {
  HealthcareServiceError,
  createAppointment,
  createHospital,
  createInvitation,
  createInventoryItem,
  createLabRequest,
  createPatientRecord,
  acceptInvitation,
  getDashboardSummary,
  getPatientRecords,
  grantDoctorAccess,
  listDoctorAccess,
  listAccessiblePatients,
  listAppointments,
  listLabRequests,
  listInventory,
  listPrescriptions,
  listAuditLogs,
  listDoctors,
  listHospitals,
  revokeDoctorAccess,
  adjustInventory,
  dispensePrescription,
  updateAppointmentStatus,
  updateLabRequestStatus,
};
