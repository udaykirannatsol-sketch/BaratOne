const authService = require("../services/authService");

async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function currentUser(req, res) {
  res.json({ user: req.authUser });
}

async function changePassword(req, res, next) {
  try {
    const result = await authService.changePassword(req.authUser.id, req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function updateEmail(req, res, next) {
  try {
    const result = await authService.updateEmail(req.authUser.id, req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  currentUser,
  changePassword,
  updateEmail,
};
