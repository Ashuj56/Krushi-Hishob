const express = require("express");
const cors    = require("cors");
const { requireAuth } = require("./auth");

const app = express();
app.set("trust proxy", 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "50kb" }));

// ── Simple 120 req/min per-IP rate limiter ───────────────────────────────────
const RATE_LIMIT_MAX = 120;
const RATE_WINDOW_MS = 60 * 1000;
const ipHits = new Map();

function rateLimiter(req, res, next) {
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || "unknown";
  const now = Date.now();
  let rec = ipHits.get(ip);
  if (!rec || now >= rec.resetAt) {
    rec = { count: 1, resetAt: now + RATE_WINDOW_MS };
    // Prevent unbounded growth under DDoS
    if (ipHits.size >= 10000) {
      const oldest = ipHits.keys().next().value;
      if (oldest !== undefined) ipHits.delete(oldest);
    }
    ipHits.set(ip, rec);
    return next();
  }
  rec.count++;
  if (rec.count > RATE_LIMIT_MAX) {
    const retrySec = Math.max(1, Math.ceil((rec.resetAt - now) / 1000));
    res.setHeader("Retry-After", String(retrySec));
    return res.status(429).json({ detail: "Too many requests. Please slow down." });
  }
  next();
}

app.use("/api", rateLimiter);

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
