require("dotenv").config();

const { pool, initializeDatabase } = require("../config/database");

async function bootstrapSuperAdmin() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Usage: npm run bootstrap:super-admin -- <existing-account-email>");
  }

  await initializeDatabase();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(684319220)");

    const existingAdmin = await client.query(
      "SELECT 1 FROM users WHERE role = 'super_admin' LIMIT 1"
    );
    if (existingAdmin.rowCount > 0) {
      throw new Error("A Super Admin is already configured; bootstrap can only run once.");
    }

    const result = await client.query(
      `UPDATE users
       SET role = 'super_admin', hospital_id = NULL, updated_at = NOW()
       WHERE LOWER(email) = $1 AND role = 'patient'
       RETURNING id`,
      [email]
    );
    if (result.rowCount !== 1) {
      throw new Error("No Patient account matched that email; create the account first.");
    }

    await client.query(
      `INSERT INTO healthcare_audit_logs
         (actor_user_id, action, resource_type, resource_id)
       VALUES ($1, 'bootstrap.super_admin', 'user', $1)`,
      [result.rows[0].id]
    );
    await client.query("COMMIT");
    console.log("The existing account is now the initial Super Admin.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

bootstrapSuperAdmin().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
