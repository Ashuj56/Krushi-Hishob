const express = require("express");
const cors    = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// All route files now export async-aware routers.
// We mount them; Express 5 handles async errors automatically.
// (Express 4 needs manual try/catch or asyncHandler — added in each route.)
app.use("/api/settings",  require("./routes/settings"));
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/labourers", require("./routes/labourers"));
app.use("/api/fields",    require("./routes/fields"));
app.use("/api/entries",   require("./routes/entries"));
app.use("/api/payments",  require("./routes/payments"));
app.use("/api/reports",   require("./routes/reports"));

app.get("/api/health", (_req, res) => res.json({ status: "ok", app: "KrushiHishob" }));

// Global error handler
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({ detail: err.message || "Internal server error" });
});

module.exports = app;
