
const { pool } = require("../config/database");

// Get logged-in user's profile
async function getProfile(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT
        id,
        full_name AS "fullName",
        email,
        bio,
        avatar_url AS "avatarUrl",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
       FROM users
       WHERE id = $1`,
      [req.authUser.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        error: "User profile not found.",
      });
    }

    return res.json({
      success: true,
      profile: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
}

// Update profile details
async function updateProfile(req, res, next) {
  try {
    const fullName =
      typeof req.body.fullName === "string"
        ? req.body.fullName.trim()
        : "";

    const bio =
      typeof req.body.bio === "string"
        ? req.body.bio.trim()
        : "";

    const avatarUrl =
      typeof req.body.avatarUrl === "string"
        ? req.body.avatarUrl.trim()
        : null;

    if (!fullName || fullName.length > 100) {
      return res.status(400).json({
        error: "Name must be between 1 and 100 characters.",
      });
    }

    if (bio.length > 500) {
      return res.status(400).json({
        error: "Bio cannot exceed 500 characters.",
      });
    }

    if (avatarUrl && avatarUrl.length > 2048) {
      return res.status(400).json({
        error: "Avatar URL is too long.",
      });
    }

    const result = await pool.query(
      `UPDATE users
       SET full_name = $1,
           bio = $2,
           avatar_url = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING
         id,
         full_name AS "fullName",
         email,
         bio,
         avatar_url AS "avatarUrl",
         created_at AS "createdAt",
         updated_at AS "updatedAt"`,
      [fullName, bio, avatarUrl || null, req.authUser.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        error: "User profile not found.",
      });
    }

    return res.json({
      success: true,
      message: "Profile updated successfully.",
      profile: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
}

// Upload profile photo
async function uploadAvatar(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "Please select a profile photo.",
      });
    }

    const avatarUrl =
      `${req.protocol}://${req.get("host")}/uploads/profiles/${req.file.filename}`;

    const result = await pool.query(
      `UPDATE users
       SET avatar_url = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING
         id,
         full_name AS "fullName",
         email,
         bio,
         avatar_url AS "avatarUrl",
         created_at AS "createdAt",
         updated_at AS "updatedAt"`,
      [avatarUrl, req.authUser.id]
    );

    if (!result.rows[0]) {
      const fs = require("fs");
      fs.unlink(req.file.path, () => {});

      return res.status(404).json({
        error: "User profile not found.",
      });
    }

    return res.json({
      success: true,
      message: "Profile photo uploaded successfully.",
      profile: result.rows[0],
    });
  } catch (error) {
    if (req.file) {
      const fs = require("fs");
      fs.unlink(req.file.path, () => {});
    }

    next(error);
  }
}

// Export all profile functions
module.exports = {
  getProfile,
  updateProfile,
  uploadAvatar,
};
