
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool, isDatabaseReady } = require("../config/database");
const { HEALTHCARE_ROLES } = require("../config/healthcareRoles");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_MAX_BYTES = 72;

class AuthServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function assertAuthReady() {
  // Check PostgreSQL connection
  if (!pool || !isDatabaseReady()) {
    throw new AuthServiceError(
      503,
      "Account service is not ready. Please check PostgreSQL connection."
    );
  }

  // Check JWT Secret
  if (
    !process.env.JWT_SECRET ||
    Buffer.byteLength(process.env.JWT_SECRET) < 32
  ) {
    throw new AuthServiceError(
      503,
      "Account service is not ready. JWT_SECRET must be at least 32 characters."
    );
  }
}

function normalizeRegistration(body) {
  const fullName =
    typeof body.fullName === "string" ? body.fullName.trim() : "";

  const email =
    typeof body.email === "string"
      ? body.email.trim().toLowerCase()
      : "";

  const password =
    typeof body.password === "string" ? body.password : "";

  if (!fullName || fullName.length > 100) {
    throw new AuthServiceError(
      400,
      "Enter a name between 1 and 100 characters."
    );
  }

  if (
    !email ||
    email.length > 254 ||
    !EMAIL_PATTERN.test(email)
  ) {
    throw new AuthServiceError(
      400,
      "Enter a valid email address."
    );
  }

  const passwordBytes = Buffer.byteLength(password, "utf8");

  if (passwordBytes < 8 || passwordBytes > BCRYPT_MAX_BYTES) {
    throw new AuthServiceError(
      400,
      "Password must be 8-72 bytes long."
    );
  }

  return { fullName, email, password };
}

function normalizeLogin(body) {
  const email =
    typeof body.email === "string"
      ? body.email.trim().toLowerCase()
      : "";

  const password =
    typeof body.password === "string" ? body.password : "";
  const role =
    typeof body.role === "string" ? body.role.trim() : "";

  if (!email || !password) {
    throw new AuthServiceError(
      400,
      "Enter your email address and password."
    );
  }

  if (role && !HEALTHCARE_ROLES.includes(role)) {
    throw new AuthServiceError(400, "Select a valid Healthcare role.");
  }

  return { email, password, role };
}

function createToken(user) {
  return jwt.sign(
    { sub: String(user.id) },
    process.env.JWT_SECRET,
    { expiresIn: "12h" }
  );
}

function serializeUser(user) {
  if (!HEALTHCARE_ROLES.includes(user.role)) {
    throw new AuthServiceError(403, "Your account has no authorized role.");
  }

  return {
    id: String(user.id),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    hospitalId: user.hospitalId === null || user.hospitalId === undefined
      ? null
      : String(user.hospitalId),
  };
}

async function register(body) {
  assertAuthReady();

  const { fullName, email, password } =
    normalizeRegistration(body);

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, full_name AS "fullName", email, role,
         hospital_id AS "hospitalId"`,
      [fullName, email, passwordHash]
    );

    const user = serializeUser(result.rows[0]);

    return {
      token: createToken(user),
      user,
    };
  } catch (error) {
    if (error.code === "23505") {
      throw new AuthServiceError(
        409,
        "An account with this email already exists."
      );
    }

    throw error;
  }
}

async function login(body) {
  assertAuthReady();

  const { email, password, role } = normalizeLogin(body);

  const result = await pool.query(
    `SELECT id, full_name AS "fullName", email, password_hash, role,
       hospital_id AS "hospitalId"
     FROM users
     WHERE email = $1`,
    [email]
  );

  const storedUser = result.rows[0];

  if (
    !storedUser ||
    !(await bcrypt.compare(password, storedUser.password_hash))
  ) {
    throw new AuthServiceError(
      401,
      "Email or password is incorrect."
    );
  }

  if (role && storedUser.role !== role) {
    throw new AuthServiceError(
      403,
      "This account is not registered for the selected role."
    );
  }

  const user = serializeUser(storedUser);

  return {
    token: createToken(user),
    user,
  };
}

async function getUserFromToken(token) {
  assertAuthReady();

  let payload;

  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AuthServiceError(
      401,
      "Your session has expired. Please sign in again."
    );
  }

  const result = await pool.query(
    `SELECT id, full_name AS "fullName", email, role,
       hospital_id AS "hospitalId"
     FROM users
     WHERE id = $1`,
    [payload.sub]
  );

  if (!result.rows[0]) {
    throw new AuthServiceError(
      401,
      "Your account is no longer available."
    );
  }

  return serializeUser(result.rows[0]);
}

async function changePassword(userId, body) {
  assertAuthReady();

  const currentPassword =
    typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword =
    typeof body.newPassword === "string" ? body.newPassword : "";
  const confirmPassword =
    typeof body.confirmPassword === "string" ? body.confirmPassword : "";

  if (!currentPassword || !newPassword || !confirmPassword) {
    throw new AuthServiceError(400, "Enter your current and new passwords.");
  }

  if (newPassword !== confirmPassword) {
    throw new AuthServiceError(400, "New passwords do not match.");
  }

  const passwordBytes = Buffer.byteLength(newPassword, "utf8");
  if (passwordBytes < 8 || passwordBytes > BCRYPT_MAX_BYTES) {
    throw new AuthServiceError(400, "New password must be 8-72 bytes long.");
  }

  const result = await pool.query(
    `SELECT password_hash FROM users WHERE id = $1`,
    [userId]
  );

  if (!result.rows[0]) {
    throw new AuthServiceError(404, "User account not found.");
  }

  const matches = await bcrypt.compare(
    currentPassword,
    result.rows[0].password_hash
  );
  if (!matches) {
    throw new AuthServiceError(401, "Current password is incorrect.");
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await pool.query(
    `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
    [passwordHash, userId]
  );

  return { success: true, message: "Password changed successfully." };
}

async function updateEmail(userId, body) {
  assertAuthReady();

  const email =
    typeof body.email === "string"
      ? body.email.trim().toLowerCase()
      : "";

  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new AuthServiceError(400, "Enter a valid email address.");
  }

  try {
    const result = await pool.query(
      `UPDATE users
       SET email = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, full_name AS "fullName", email, role,
         hospital_id AS "hospitalId"`,
      [email, userId]
    );

    if (!result.rows[0]) {
      throw new AuthServiceError(404, "User account not found.");
    }

    return {
      success: true,
      message: "Email updated successfully.",
      user: serializeUser(result.rows[0]),
    };
  } catch (error) {
    if (error.code === "23505") {
      throw new AuthServiceError(409, "An account with this email already exists.");
    }
    throw error;
  }
}

module.exports = {
  AuthServiceError,
  register,
  login,
  getUserFromToken,
  changePassword,
  updateEmail,
};
