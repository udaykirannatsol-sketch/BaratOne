function requireRole(...allowedRoles) {
  return function authorizeRole(req, res, next) {
    if (!req.authUser) {
      return res.status(401).json({ error: "Sign in to continue." });
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      return res.status(403).json({ error: "You are not authorized for this action." });
    }

    return next();
  };
}

module.exports = requireRole;
