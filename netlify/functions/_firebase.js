const { initializeApp, cert, getApps } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");

const DEFAULT_PROJECT_ID = "gen-lang-client-0057089952";
const DEFAULT_DATABASE_ID =
  "ai-studio-android-arenora-891d625d-9f90-452c-a3fe-59115b766898";
const DEFAULT_ADMIN_EMAIL = "arenorabet@gmail.com";

class HttpApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "HttpApiError";
    this.status = status;
    this.code = code;
  }
}

function loadServiceAccountFromEnv() {
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
  if (!raw) {
    throw new HttpApiError(
      500,
      "MISSING_SERVER_CONFIG",
      "Server configuration missing: set FIREBASE_SERVICE_ACCOUNT (base64 JSON) in Netlify environment variables."
    );
  }

  let jsonStr = raw;
  if (!raw.startsWith("{")) {
    try {
      jsonStr = Buffer.from(raw, "base64").toString("utf8").trim();
    } catch {
      throw new HttpApiError(
        500,
        "INVALID_SERVER_CONFIG",
        "FIREBASE_SERVICE_ACCOUNT could not be base64-decoded."
      );
    }
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    throw new HttpApiError(
      500,
      "INVALID_SERVER_CONFIG",
      "FIREBASE_SERVICE_ACCOUNT is not valid JSON."
    );
  }

  if (parsed && typeof parsed.private_key === "string") {
    parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
  }
  return parsed;
}

let cachedContext = null;

function getFirebaseAdmin() {
  if (cachedContext) return cachedContext;

  let app = getApps()[0];
  if (!app) {
    const serviceAccount = loadServiceAccountFromEnv();
    const projectId =
      serviceAccount.project_id ||
      process.env.VITE_FIREBASE_PROJECT_ID ||
      DEFAULT_PROJECT_ID;
    app = initializeApp({
      credential: cert(serviceAccount),
      projectId,
    });
  }

  const databaseId =
    String(
      process.env.FIRESTORE_DATABASE_ID ||
        process.env.VITE_FIRESTORE_DATABASE_ID ||
        DEFAULT_DATABASE_ID
    ).trim() || DEFAULT_DATABASE_ID;

  const db = getFirestore(app, databaseId);
  const adminAuth = getAuth(app);
  cachedContext = { app, db, adminAuth };
  return cachedContext;
}

const STATIC_ALLOWED_ORIGINS = new Set(
  String(process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

function resolveCorsOrigin(originHeader) {
  const origin = String(originHeader || "").trim();
  if (!origin) return "*";
  if (STATIC_ALLOWED_ORIGINS.has(origin)) return origin;
  if (/^https:\/\/[a-z0-9.-]+\.netlify\.app$/i.test(origin)) return origin;
  if (/^https:\/\/[a-z0-9.-]+\.(web\.app|firebaseapp\.com|github\.io)$/i.test(origin)) {
    return origin;
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin;
  if (/^(capacitor|ionic):\/\/localhost$/i.test(origin)) return origin;
  if (/^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?$/i.test(origin)) return origin;
  return "";
}

function corsHeaders(event) {
  const originHeader = event?.headers?.origin || event?.headers?.Origin || "";
  const allowedOrigin = resolveCorsOrigin(originHeader);
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "3600",
    "Cache-Control": "no-store",
  };
  if (allowedOrigin) {
    headers["Access-Control-Allow-Origin"] = allowedOrigin;
    if (allowedOrigin !== "*") {
      headers.Vary = "Origin";
    }
  }
  return headers;
}

function json(statusCode, payload, event) {
  return {
    statusCode,
    headers: corsHeaders(event),
    body: JSON.stringify(payload),
  };
}

function parseJsonBody(event) {
  const raw = event?.body;
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  const text = event.isBase64Encoded
    ? Buffer.from(raw, "base64").toString("utf8")
    : String(raw);
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    throw new HttpApiError(400, "INVALID_ARGUMENT", "Invalid JSON payload.");
  }
}

async function verifyIsAdmin(db, decoded) {
  if (!decoded) return false;
  if (decoded.admin === true) return true;

  const primaryAdminEmail = String(process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL)
    .trim()
    .toLowerCase();
  const tokenEmail =
    typeof decoded.email === "string" ? decoded.email.trim().toLowerCase() : "";

  if (tokenEmail && tokenEmail === primaryAdminEmail) {
    return true;
  }

  if (tokenEmail) {
    try {
      const adminDoc = await db.collection("admins").doc("primary").get();
      if (
        adminDoc.exists &&
        String(adminDoc.get("email") || "")
          .trim()
          .toLowerCase() === tokenEmail
      ) {
        return true;
      }
    } catch {
      // ignore lookup error
    }
  }

  if (decoded.uid) {
    try {
      const userSnap = await db.collection("users").doc(String(decoded.uid)).get();
      if (userSnap.exists) {
        const role = String(userSnap.get("role") || "").trim().toUpperCase();
        if (role === "ADMIN") return true;
      }
    } catch {
      // ignore lookup error
    }
  }

  return false;
}

async function handlePreflightAndAuth(event, options = {}) {
  const method = String(event?.httpMethod || "POST").toUpperCase();
  const originHeader = event?.headers?.origin || event?.headers?.Origin || "";

  if (method === "OPTIONS") {
    return {
      earlyResponse: {
        statusCode: 204,
        headers: corsHeaders(event),
        body: "",
      },
    };
  }

  if (originHeader && !resolveCorsOrigin(originHeader)) {
    return {
      earlyResponse: json(
        403,
        { error: "CORS_FORBIDDEN", message: "Origin not allowed." },
        event
      ),
    };
  }

  if (method !== "POST") {
    return {
      earlyResponse: json(
        405,
        { error: "METHOD_NOT_ALLOWED", message: "Method not allowed. Use POST." },
        event
      ),
    };
  }

  const authHeader = String(
    event?.headers?.authorization || event?.headers?.Authorization || ""
  ).trim();
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = bearerMatch ? bearerMatch[1].trim() : "";

  if (!idToken) {
    throw new HttpApiError(
      401,
      "UNAUTHENTICATED",
      "Authentication required. Please sign in again."
    );
  }

  const { db, adminAuth } = getFirebaseAdmin();

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(idToken, true);
  } catch {
    throw new HttpApiError(
      401,
      "UNAUTHENTICATED",
      "Session expired or invalid. Please sign in again."
    );
  }

  const uid = String(decoded.uid || "").trim();
  if (!uid) {
    throw new HttpApiError(401, "UNAUTHENTICATED", "Invalid user token.");
  }

  if (options.requireAdmin) {
    const ok = await verifyIsAdmin(db, decoded);
    if (!ok) {
      throw new HttpApiError(
        403,
        "FORBIDDEN",
        "Only authorized admin can perform this action."
      );
    }
  }

  const body = parseJsonBody(event);
  return { db, adminAuth, uid, decoded, body, earlyResponse: null };
}

function handleError(err, event, label) {
  if (err instanceof HttpApiError) {
    return json(err.status, { error: err.code, message: err.message }, event);
  }
  console.error(`${label} failed:`, err);
  return json(
    500,
    { error: "INTERNAL", message: "Server error. Please try again." },
    event
  );
}

module.exports = {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_DATABASE_ID,
  DEFAULT_PROJECT_ID,
  FieldValue,
  Timestamp,
  HttpApiError,
  getFirebaseAdmin,
  verifyIsAdmin,
  handlePreflightAndAuth,
  handleError,
  json,
  corsHeaders,
  parseJsonBody,
};
