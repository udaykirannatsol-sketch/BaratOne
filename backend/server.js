
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const path = require("path");
require("dotenv").config();

// Routes
const authRoutes = require("./routes/authRoutes");
const profileRoutes = require("./routes/profileRoutes");
const healthcareRoutes = require("./routes/healthcareRoutes");

// Services
const { AuthServiceError } = require("./services/authService");
const { initializeDatabase } = require("./config/database");

const app = express();
const allowedOrigins = new Set([
  process.env.FRONTEND_URL,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
].filter(Boolean));

// Security
app.use(helmet());

app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, !origin || allowedOrigins.has(origin));
    },
  })
);

// Middleware
app.use(express.json({ limit: "10mb" }));

app.use(
  "/uploads",
  helmet.crossOriginResourcePolicy({ policy: "cross-origin" }),
  express.static(path.join(__dirname, "uploads"))
);

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/healthcare", healthcareRoutes);

// Home Route
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to BARATHONE API",
  });
});

// Health Check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "BARATHONE Backend is running!",
  });
});

// Global Error Handler
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof AuthServiceError) {
    return res.status(error.status).json({
      error: error.message,
    });
  }

  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({
      error: error.message || "The request could not be completed.",
    });
  }

  console.error("Unhandled API error:", error.message);

  return res.status(500).json({
    error: "Something went wrong. Please try again.",
  });
});

// Server
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await initializeDatabase();

    app.listen(PORT, () => {
      console.log(`BARATHONE Server running on port ${PORT}`);
      console.log("Authentication, Profile, and Healthcare APIs are ready.");
    });
  } catch (error) {
    console.error("Database initialization failed. Server not started.");
    process.exit(1);
  }
}

startServer();
