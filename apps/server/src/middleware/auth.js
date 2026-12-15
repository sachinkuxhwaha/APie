import crypto from "crypto";
import User from "../models/User.js";
import Team from "../models/Team.js";
import Project from "../models/Project.js";

const JWT_SECRET =
  process.env.JWT_SECRET || "apie-dev-secret-change-in-production-2026";
const TOKEN_TTL_SEC = 60 * 60 * 24 * 14; // 14 days

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(str) {
  let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  return Buffer.from(b64, "base64").toString("utf8");
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signToken(payload) {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SEC,
    }),
  );
  const sig = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${header}.${body}`)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `${header}.${body}.${sig}`;
}

export function verifyToken(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(`${header}.${body}`)
      .digest("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");

    if (sig !== expectedSig) return null;
    const decoded = JSON.parse(base64UrlDecode(body));
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

// Middleware: attaches req.user (if valid Bearer JWT) and req.guestToken (if x-guest-token header present)
export async function resolveIdentity(req, res, next) {
  req.user = null;
  req.guestToken = null;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const decoded = verifyToken(token);
    if (decoded?.userId) {
      const user = await User.findById(decoded.userId)
        .select("_id name email createdAt")
        .lean();
      if (user) {
        req.user = user;
      }
    }
  }

  const guestHeader = req.headers["x-guest-token"];
  if (typeof guestHeader === "string" && guestHeader.trim().length >= 12) {
    req.guestToken = guestHeader.trim();
  }

  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

// Checks whether the current user or guest session can access a given projectId
export async function findAccessibleProject(projectId, req) {
  const project = await Project.findById(projectId).lean();
  if (!project) return { project: null, role: null };

  // 1. Authenticated user check
  if (req.user) {
    const uid = String(req.user._id);

    // Personal project owned by user
    if (!project.teamId && project.ownerId && String(project.ownerId) === uid) {
      return { project, role: "leader" };
    }

    // Team project where user is a member
    if (project.teamId) {
      const team = await Team.findById(project.teamId).lean();
      if (team) {
        if (String(team.ownerId) === uid) {
          return { project, role: "leader", team };
        }
        const member = team.members.find((m) => String(m.userId) === uid);
        if (member) {
          return { project, role: member.role, team };
        }
      }
    }

    return { project: null, role: null };
  }

  // 2. Guest sandbox check (isolated to this browser's guestToken)
  if (
    req.guestToken &&
    !project.ownerId &&
    !project.teamId &&
    project.guestToken === req.guestToken
  ) {
    return { project, role: "leader" };
  }

  return { project: null, role: null };
}
