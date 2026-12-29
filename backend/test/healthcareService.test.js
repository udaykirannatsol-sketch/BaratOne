const assert = require("node:assert/strict");
const test = require("node:test");
const { pool } = require("../config/database");
const healthcareService = require("../services/healthcareService");

test("receptionists cannot read patient medical records", async () => {
  await assert.rejects(
    healthcareService.getPatientRecords(
      { id: "12", role: "receptionist", hospitalId: "3" },
      "45"
    ),
    (error) => error.status === 403
  );
});

test("nurses cannot read records for patients outside their assignments", async () => {
  const originalConnect = pool.connect;
  const statements = [];
  pool.connect = async () => ({
    query: async (sql) => {
      statements.push(sql);
      if (sql.includes("healthcare_care_assignments")) return { rows: [] };
      return { rows: [] };
    },
    release: () => {},
  });

  try {
    await assert.rejects(
      healthcareService.getPatientRecords(
        { id: "12", role: "nurse", hospitalId: "3" },
        "45"
      ),
      (error) => error.status === 403
    );
    assert.equal(
      statements.some((sql) => sql.includes("FROM healthcare_patient_records")),
      false
    );
    assert.equal(statements.includes("ROLLBACK"), true);
  } finally {
    pool.connect = originalConnect;
  }
});

test("doctor record reads are limited to the doctor's hospital", async () => {
  const originalConnect = pool.connect;
  const calls = [];
  pool.connect = async () => ({
    query: async (sql, values) => {
      calls.push({ sql, values });
      if (sql.includes("healthcare_patient_access")) {
        return { rows: [{ hospitalId: "3" }] };
      }
      return { rows: [] };
    },
    release: () => {},
  });

  try {
    await healthcareService.getPatientRecords(
      { id: "12", role: "doctor", hospitalId: "3" },
      "45"
    );
    const recordQuery = calls.find((call) =>
      call.sql.includes("FROM healthcare_patient_records")
    );
    assert.deepEqual(recordQuery.values, ["45", "3"]);
    assert.match(recordQuery.sql, /hospital_id = \$2/);
  } finally {
    pool.connect = originalConnect;
  }
});

test("only super admins and hospital admins can read audit logs", async () => {
  await assert.rejects(
    healthcareService.listAuditLogs({
      id: "12",
      role: "doctor",
      hospitalId: "3",
    }),
    (error) => error.status === 403
  );
});

test("staff invitations cannot be self-provisioned or bypassed by the Super Admin", async () => {
  await assert.rejects(
    healthcareService.createInvitation(
      { id: "12", role: "patient", hospitalId: null },
      { email: "person@example.com", fullName: "Person", role: "doctor" }
    ),
    (error) => error.status === 403
  );
  await assert.rejects(
    healthcareService.createInvitation(
      { id: "1", role: "super_admin", hospitalId: null },
      { email: "person@example.com", fullName: "Person", role: "doctor", hospitalId: "2" }
    ),
    (error) => error.status === 400
  );
});

test("hospital staff can only list their assigned hospital", async () => {
  const originalQuery = pool.query;
  let query;
  let values;
  pool.query = async (sql, params) => {
    query = sql;
    values = params;
    return { rows: [] };
  };

  try {
    await healthcareService.listHospitals({
      id: "12",
      role: "receptionist",
      hospitalId: "3",
    });
    assert.match(query, /WHERE id = \$1/);
    assert.deepEqual(values, ["3"]);
  } finally {
    pool.query = originalQuery;
  }
});

test("laboratory reports cannot be submitted without a valid processing transition", async () => {
  await assert.rejects(
    healthcareService.updateLabRequestStatus(
      { id: "12", role: "lab_technician", hospitalId: "3" },
      "54",
      { status: "completed", reportTitle: "Test", reportPayload: {} }
    ),
    (error) => error.status === 400
  );
  await assert.rejects(
    healthcareService.createLabRequest(
      { id: "12", role: "patient", hospitalId: null },
      { patientId: "45", testName: "Blood test" }
    ),
    (error) => error.status === 403
  );
  await assert.rejects(
    healthcareService.updateLabRequestStatus(
      { id: "12", role: "lab_technician", hospitalId: "3" },
      "54",
      { status: "toString" }
    ),
    (error) => error.status === 400
  );
});

test("appointment status changes are role-specific", async () => {
  await assert.rejects(
    healthcareService.updateAppointmentStatus(
      { id: "12", role: "nurse", hospitalId: "3" },
      "54",
      "completed"
    ),
    (error) => error.status === 403
  );
  await assert.rejects(
    healthcareService.updateAppointmentStatus(
      { id: "12", role: "patient" },
      "54",
      "toString"
    ),
    (error) => error.status === 403
  );
});

test("unsafe JavaScript numbers are rejected for BIGINT identifiers", async () => {
  await assert.rejects(
    healthcareService.grantDoctorAccess(
      { id: "12", role: "patient" },
      Number.MAX_SAFE_INTEGER + 1
    ),
    (error) => error.status === 400
  );
});

test("medicine inventory is restricted to pharmacists and validates expiry dates", async () => {
  await assert.rejects(
    healthcareService.listInventory({ id: "12", role: "doctor", hospitalId: "3" }),
    (error) => error.status === 403
  );
  await assert.rejects(
    healthcareService.createInventoryItem(
      { id: "12", role: "pharmacist", hospitalId: "3" },
      {
        name: "Medicine",
        quantity: 10,
        lowStockThreshold: 2,
        expiresOn: "2026-02-31",
      }
    ),
    (error) => error.status === 400
  );
});

test("only pharmacists can dispense prescriptions", async () => {
  await assert.rejects(
    healthcareService.dispensePrescription(
      { id: "12", role: "patient", hospitalId: null },
      "54"
    ),
    (error) => error.status === 403
  );
});

test("prescription dispensing rejects insufficient and expired stock without mutation", async () => {
  const originalConnect = pool.connect;
  const statements = [];
  let inventoryRow = { id: "9", quantity: 2, expired: false };
  pool.connect = async () => ({
    query: async (sql) => {
      statements.push(sql);
      if (sql.includes("FROM healthcare_prescriptions")) {
        return {
          rows: [{
            id: "54",
            patientId: "45",
            medicineName: "Medicine",
            quantity: 3,
            status: "pending",
          }],
        };
      }
      if (sql.includes("FROM healthcare_medicine_inventory")) {
        return { rows: [inventoryRow] };
      }
      return { rows: [] };
    },
    release: () => {},
  });

  try {
    await assert.rejects(
      healthcareService.dispensePrescription(
        { id: "12", role: "pharmacist", hospitalId: "3" },
        "54"
      ),
      (error) => error.status === 409
    );
    assert.equal(statements.some((sql) => sql.includes("UPDATE healthcare_prescriptions")), false);
    assert.equal(statements.some((sql) => sql.includes("INSERT INTO healthcare_pharmacy_transactions")), false);
    assert.equal(statements.includes("ROLLBACK"), true);

    inventoryRow = { id: "9", quantity: 5, expired: true };
    statements.length = 0;
    await assert.rejects(
      healthcareService.dispensePrescription(
        { id: "12", role: "pharmacist", hospitalId: "3" },
        "54"
      ),
      (error) => error.status === 409
    );
    assert.equal(statements.some((sql) => sql.includes("UPDATE healthcare_prescriptions")), false);
    assert.equal(statements.includes("ROLLBACK"), true);
  } finally {
    pool.connect = originalConnect;
  }
});
