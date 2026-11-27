const app    = require("./src/app");
const { getDb } = require("./src/db");

const PORT = process.env.PORT || 8000;

// Warm up the DB (async WASM load) before accepting connections.
getDb().then(() => {
  app.listen(PORT, () => {
    console.log(`\n  KrushiHishob API  →  http://localhost:${PORT}`);
    console.log("  Press Ctrl+C to stop.\n");
  });
}).catch(err => {
  console.error("Failed to initialise database:", err);
  process.exit(1);
});
