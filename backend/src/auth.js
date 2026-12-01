const crypto = require("crypto");

const SECRET = process.env.JWT_SECRET || "krushihishob-jwt-secret-change-in-prod";
const TTL_SEC = 60 * 60 * 24 * 30; // 30 days

const b64u = (v) =>
  Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");

function signToken(payload) {
  const header = b64u({ alg: "HS256", typ: "JWT" });
  const body = b64u({ ...payload, exp: Math.floor(Date.now() / 1000) + TTL_SEC });
  const sig = crypto.createHmac("sha256", SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac("sha256", SECRET).update(`${header}.${body}`).digest("base64url");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function extractToken(req) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|;\s*)krushi_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function requireAuth(req, res, next) {
  const payload = verifyToken(extractToken(req));
  if (!payload || !payload.id) {
    return res.status(401).json({ detail: "Unauthorized: valid JWT required" });
  }
  req.farmerId = payload.id;
  req.headers["x-farmer-id"] = String(payload.id);
  next();
}

function setAuthCookie(res, token) {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie("krushi_token", token, {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    maxAge: TTL_SEC * 1000,
    path: "/",
  });
}

module.exports = { signToken, verifyToken, requireAuth, setAuthCookie };
