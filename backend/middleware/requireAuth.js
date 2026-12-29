const { getUserFromToken } = require("../services/authService");

async function requireAuth(req, res, next) {
  const authorization = req.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return res.status(401).json({ error: "Sign in to continue." });
  }

  try {
    req.authUser = await getUserFromToken(match[1]);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireAuth;
