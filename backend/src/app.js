const express = require("express");
const cors    = require("cors");
const { requireAuth } = require("./auth");

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// Public: /api/settings/register, /api/settings/login, /api/health, /
// Protected: all data routes + /api/settings (/ & /rate)
app.use("/api/settings",  require("./routes/settings"));
app.use("/api/dashboard", requireAuth, require("./routes/dashboard"));
app.use("/api/labourers", requireAuth, require("./routes/labourers"));
app.use("/api/fields",    requireAuth, require("./routes/fields"));
app.use("/api/entries",   requireAuth, require("./routes/entries"));
app.use("/api/payments",  requireAuth, require("./routes/payments"));
app.use("/api/reports",   requireAuth, require("./routes/reports"));

app.get("/", (_req, res) =>
  res.json({
    status: "ok",
    app: "KrushiHishob API",
    database: "Supabase PostgreSQL",
    health: "/api/health",
  })
);
app.get("/api/health", (_req, res) => res.json({ status: "ok", app: "KrushiHishob" }));

// Global error handler
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({ detail: err.message || "Internal server error" });
});

module.exports = app;
