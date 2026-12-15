import express from "express";
import crypto from "crypto";
import { z } from "zod";
import User from "../models/User.js";
import Team from "../models/Team.js";
import Project from "../models/Project.js";
import RequestEvent from "../models/RequestEvent.js";
import {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
} from "../middleware/auth.js";
import { sendVerificationEmail } from "../utils/mailer.js";

const router = express.Router();

const registerSchema = z.object({
  name: z.string().min(2).max(60),
  email: z.string().email(),
  password: z.string().min(6).max(100),
});

const verifySchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  guestToken: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  guestToken: z.string().optional(),
});

function hashOtp(code) {
  return crypto.createHash("sha256").update(String(code)).digest("hex");
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 999999));
}

async function migrateGuestProjects(guestToken, userId) {
  if (!guestToken || guestToken.length < 12) return 0;
  const result = await Project.updateMany(
    { guestToken, ownerId: null, teamId: null },
    {
      $set: { ownerId: userId, guestToken: null, expiresAt: null },
    },
  );
  return result.modifiedCount || 0;
}

// POST /api/v1/auth/register — Step 1: Create unverified user & send 6-digit email OTP
router.post("/register", async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error:
          parsed.error.issues[0]?.message || "Invalid registration details",
      });
    }

    const { name, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing && existing.isVerified) {
      return res.status(409).json({ error: "Email is already registered" });
    }

    const otp = generateSixDigitOtp();
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    if (existing && !existing.isVerified) {
      existing.name = name.trim();
      existing.passwordHash = hashPassword(password);
      existing.verificationCodeHash = otpHash;
      existing.verificationExpiresAt = expiresAt;
      await existing.save();
    } else {
      await User.create({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash: hashPassword(password),
        isVerified: false,
        verificationCodeHash: otpHash,
        verificationExpiresAt: expiresAt,
      });
    }

    const mailResult = await sendVerificationEmail({
      to: normalizedEmail,
      name: name.trim(),
      code: otp,
    });

    res.status(200).json({
      success: true,
      requiresVerification: true,
      email: normalizedEmail,
      // Returned only when SMTP is not configured locally so dev testing works smoothly
      devOtp: mailResult.devCode || undefined,
    });
  } catch (error) {
    console.error("Register error:", error.message);
    res.status(500).json({ error: "Failed to start registration" });
  }
});

// POST /api/v1/auth/verify-email — Step 2: Verify 6-digit OTP & issue JWT
router.post("/verify-email", async (req, res) => {
  try {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Please enter the 6-digit verification code" });
    }

    const { email, code, guestToken } = parsed.data;
    const user = await User.findOne({ email: email.toLowerCase().trim() });

    if (!user) {
      return res.status(404).json({ error: "Account not found" });
    }
    if (user.isVerified) {
      const token = signToken({ userId: String(user._id) });
      return res.status(200).json({
        success: true,
        token,
        user: { id: user._id, name: user.name, email: user.email },
      });
    }

    if (
      !user.verificationCodeHash ||
      !user.verificationExpiresAt ||
      user.verificationExpiresAt < new Date()
    ) {
      return res.status(400).json({
        error: "Verification code expired. Please request a new code.",
      });
    }

    if (hashOtp(code.trim()) !== user.verificationCodeHash) {
      return res.status(400).json({ error: "Invalid verification code" });
    }

    user.isVerified = true;
    user.verificationCodeHash = null;
    user.verificationExpiresAt = null;
    await user.save();

    const migratedCount = await migrateGuestProjects(guestToken, user._id);
    const token = signToken({ userId: String(user._id) });

    res.status(200).json({
      success: true,
      token,
      migratedProjects: migratedCount,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Verify email error:", error.message);
    res.status(500).json({ error: "Failed to verify email" });
  }
});

// POST /api/v1/auth/resend-code
router.post("/resend-code", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== "string") {
      return res.status(400).json({ error: "Email is required" });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ error: "Account not found" });
    }
    if (user.isVerified) {
      return res.status(400).json({ error: "Email is already verified" });
    }

    const otp = generateSixDigitOtp();
    user.verificationCodeHash = hashOtp(otp);
    user.verificationExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const mailResult = await sendVerificationEmail({
      to: user.email,
      name: user.name,
      code: otp,
    });

    res.status(200).json({
      success: true,
      devOtp: mailResult.devCode || undefined,
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to resend verification code" });
  }
});

// POST /api/v1/auth/login — Allows verified emails only
router.post("/login", async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const { email, password, guestToken } = parsed.data;
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    if (!user.isVerified) {
      const otp = generateSixDigitOtp();
      user.verificationCodeHash = hashOtp(otp);
      user.verificationExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
      await user.save();

      const mailResult = await sendVerificationEmail({
        to: user.email,
        name: user.name,
        code: otp,
      });

      return res.status(403).json({
        error: "Please verify your email address before signing in.",
        needsVerification: true,
        email: user.email,
        devOtp: mailResult.devCode || undefined,
      });
    }

    const migratedCount = await migrateGuestProjects(guestToken, user._id);
    const token = signToken({ userId: String(user._id) });

    res.status(200).json({
      success: true,
      token,
      migratedProjects: migratedCount,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);
    res.status(500).json({ error: "Failed to sign in" });
  }
});

// GET /api/v1/auth/me
router.get("/me", requireAuth, async (req, res) => {
  try {
    const teams = await Team.find({
      $or: [{ ownerId: req.user._id }, { "members.userId": req.user._id }],
    })
      .populate("members.userId", "name email")
      .sort({ createdAt: -1 })
      .lean();

    const formattedTeams = teams.map((t) => {
      const isOwner = String(t.ownerId) === String(req.user._id);
      const memberEntry = t.members.find(
        (m) => String(m.userId?._id || m.userId) === String(req.user._id),
      );
      return {
        _id: t._id,
        name: t.name,
        inviteCode: t.inviteCode,
        myRole: isOwner ? "leader" : memberEntry?.role || "member",
        members: t.members.map((m) => ({
          userId: m.userId?._id || m.userId,
          name: m.userId?.name || "Teammate",
          email: m.userId?.email || "",
          role:
            String(t.ownerId) === String(m.userId?._id || m.userId)
              ? "leader"
              : m.role,
          joinedAt: m.joinedAt,
        })),
      };
    });

    res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
      },
      teams: formattedTeams,
    });
  } catch (error) {
    console.error("Auth me error:", error.message);
    res.status(500).json({ error: "Failed to load session" });
  }
});

// DELETE /api/v1/auth/me — Permanently delete user account + cascading cleanup
router.delete("/me", requireAuth, async (req, res) => {
  try {
    const userId = req.user._id;

    // 1. Delete user's personal projects & their telemetry events
    const personalProjects = await Project.find({
      ownerId: userId,
      teamId: null,
    })
      .select("_id")
      .lean();
    const personalProjectIds = personalProjects.map((p) => p._id);

    if (personalProjectIds.length > 0) {
      await RequestEvent.deleteMany({ projectId: { $in: personalProjectIds } });
      await Project.deleteMany({ _id: { $in: personalProjectIds } });
    }

    // 2. Delete teams owned by this user + their team projects & telemetry
    const ownedTeams = await Team.find({ ownerId: userId })
      .select("_id")
      .lean();
    const ownedTeamIds = ownedTeams.map((t) => t._id);

    if (ownedTeamIds.length > 0) {
      const teamProjects = await Project.find({ teamId: { $in: ownedTeamIds } })
        .select("_id")
        .lean();
      const teamProjectIds = teamProjects.map((p) => p._id);
      if (teamProjectIds.length > 0) {
        await RequestEvent.deleteMany({ projectId: { $in: teamProjectIds } });
        await Project.deleteMany({ _id: { $in: teamProjectIds } });
      }
      await Team.deleteMany({ _id: { $in: ownedTeamIds } });
    }

    // 3. Remove user from any teams they joined as a member
    await Team.updateMany(
      { "members.userId": userId },
      { $pull: { members: { userId } } },
    );

    // 4. Delete the User document
    await User.findByIdAndDelete(userId);

    res.status(200).json({ success: true });
  } catch (error) {
    console.error("Delete account error:", error.message);
    res.status(500).json({ error: "Failed to delete account" });
  }
});

export default router;
