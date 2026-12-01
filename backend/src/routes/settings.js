const { Router } = require("express");
const { getDb, get, run, getRate, getFarmerId } = require("../db");
const { signToken, requireAuth, setAuthCookie } = require("../auth");
const { getCache, setCache, invalidateFarmer } = require("../cache");

const router = Router();

/**
 * POST /api/settings/register
 * Body: { phone: "9876543210", pin: "1234", name: "Balaji Patil" }
 */
router.post("/register", async (req, res, next) => {
  try {
    const rawPhone = (req.body.phone || "").trim().replace(/\D/g, "");
    const pin = (req.body.pin || "").trim();
    const name = (req.body.name || "").trim();

    if (!name) {
      return res.status(400).json({ detail: "Farmer name is required" });
    }
    if (rawPhone.length < 10) {
      return res.status(400).json({ detail: "Please enter a valid 10-digit mobile number" });
    }
    const phone = rawPhone.slice(-10);

    if (!/^\d{4}$/.test(pin)) {
      return res.status(400).json({ detail: "Password / PIN must be exactly 4 digits" });
    }

    const db = await getDb();
    const existing = await get(db, "SELECT id FROM farmers WHERE phone = ?", [phone]);
    if (existing) {
      return res.status(409).json({ detail: "This mobile number is already registered. Please Login." });
    }

    const { lastInsertRowid } = await run(
      db,
      "INSERT INTO farmers (phone, pin, name, rate_per_kg) VALUES (?, ?, ?, 10)",
      [phone, pin, name]
    );

    const farmer = await get(db, "SELECT id, phone, name, rate_per_kg FROM farmers WHERE id = ?", [lastInsertRowid]);
    const token = signToken({ id: farmer.id, phone: farmer.phone });
    setAuthCookie(res, token);
    res.status(201).json({
      success: true,
      token,
      farmer: {
        id: farmer.id,
        phone: farmer.phone,
        name: farmer.name,
        rate_per_kg: parseFloat(farmer.rate_per_kg),
      },
    });
  } catch (e) {
    if (e && e.code === "23505") {
      return res.status(409).json({ detail: "This mobile number is already registered. Please Login." });
    }
    next(e);
  }
});

/**
 * POST /api/settings/login
 * Body: { phone: "9876543210", pin: "1234" }
 */
router.post("/login", async (req, res, next) => {
  try {
    const rawPhone = (req.body.phone || "").trim().replace(/\D/g, "");
    const pin = (req.body.pin || "").trim();

    if (rawPhone.length < 10) {
      return res.status(400).json({ detail: "Please enter a valid 10-digit mobile number" });
    }
    const phone = rawPhone.slice(-10);

    if (!/^\d{4}$/.test(pin)) {
      return res.status(400).json({ detail: "Password / PIN must be exactly 4 digits" });
    }

    const db = await getDb();
    const farmer = await get(db, "SELECT id, phone, pin, name, rate_per_kg FROM farmers WHERE phone = ?", [phone]);
    if (!farmer) {
      return res.status(404).json({ detail: "No farmer found with this mobile number. Please register first." });
    }

    if (farmer.pin !== pin) {
      return res.status(401).json({ detail: "Incorrect 4-digit password. Please try again." });
    }

    const token = signToken({ id: farmer.id, phone: farmer.phone });
    setAuthCookie(res, token);
    res.json({
      success: true,
      token,
      farmer: {
        id: farmer.id,
        phone: farmer.phone,
        name: farmer.name,
        rate_per_kg: parseFloat(farmer.rate_per_kg),
      },
    });
  } catch (e) { next(e); }
});

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const farmerId = getFarmerId(req);
    const cached = getCache(farmerId, "rate");
    if (cached !== undefined) {
      res.setHeader("X-Cache", "HIT");
      return res.json(cached);
    }
    const db = await getDb();
    const payload = { rate_per_kg: await getRate(db, farmerId) };
    setCache(farmerId, "rate", payload);
    res.setHeader("X-Cache", "MISS");
    res.json(payload);
  } catch (e) { next(e); }
});

router.put("/rate", requireAuth, async (req, res, next) => {
  try {
    const { rate_per_kg } = req.body;
    if (typeof rate_per_kg !== "number" || rate_per_kg < 0)
      return res.status(422).json({ detail: "rate_per_kg must be a non-negative number" });

    const val = Math.round(rate_per_kg * 100) / 100;
    const db  = await getDb();
    const farmerId = getFarmerId(req);

    await run(db, "UPDATE farmers SET rate_per_kg = ? WHERE id = ?", [val, farmerId]);
    invalidateFarmer(farmerId);
    res.json({ rate_per_kg: val });
  } catch (e) { next(e); }
});

module.exports = router;
