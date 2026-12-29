
import api from "./api";

const TOKEN_KEY = "barathone.authToken";

function saveSession(session) {
  sessionStorage.setItem(TOKEN_KEY, session.token);
  return session;
}

export function getAuthToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function clearAuthSession() {
  sessionStorage.removeItem(TOKEN_KEY);
}

export async function registerAccount(details) {
  try {
    const response = await api.post("/auth/register", details);
    return saveSession(response.data);
  } catch (error) {
    throw new Error(
      error.response?.data?.error ||
      "Registration failed. Please try again."
    );
  }
}

export async function signIn(details) {
  try {
    const response = await api.post("/auth/login", details);
    return saveSession(response.data);
  } catch (error) {
    throw new Error(
      error.response?.data?.error ||
      "Login failed. Please try again."
    );
  }
}

export async function getCurrentUser() {
  try {
    const response = await api.get("/auth/me");
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.error ||
      "Unable to get current user."
    );
  }
}

export async function changePassword(details) {
  try {
    const response = await api.put("/auth/password", details);
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.error ||
      "Unable to change password."
    );
  }
}

export async function updateEmail(details) {
  try {
    const response = await api.put("/auth/email", details);
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.error ||
      "Unable to update email."
    );
  }
}
