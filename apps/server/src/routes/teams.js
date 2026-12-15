import express from "express";
import crypto from "crypto";
import Team from "../models/Team.js";
import Project from "../models/Project.js";
import RequestEvent from "../models/RequestEvent.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

// POST /api/v1/teams — Create a new Team workspace (creator becomes Team Leader)
router.post("/", requireAuth, async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return res
        .status(400)
        .json({ error: "Team name must be at least 2 characters" });
    }

    const inviteCode = "inv_" + crypto.randomBytes(10).toString("hex");
    const team = await Team.create({
      name: name.trim(),
      ownerId: req.user._id,
      inviteCode,
      members: [{ userId: req.user._id, role: "leader" }],
    });

    res.status(201).json({
      success: true,
      team: {
        _id: team._id,
        name: team.name,
        inviteCode: team.inviteCode,
        myRole: "leader",
        members: [
          {
            userId: req.user._id,
            name: req.user.name,
            email: req.user.email,
            role: "leader",
          },
        ],
      },
    });
  } catch (error) {
    console.error("Create team error:", error.message);
    res.status(500).json({ error: "Failed to create team" });
  }
});

// POST /api/v1/teams/join — Join a team using an invite code
router.post("/join", requireAuth, async (req, res) => {
  try {
    const { inviteCode } = req.body;
    if (!inviteCode || typeof inviteCode !== "string") {
      return res.status(400).json({ error: "Invite code is required" });
    }

    let cleanCode = inviteCode.trim();
    if (cleanCode.includes("invite=")) {
      const match = cleanCode.match(/invite=([a-zA-Z0-9_]+)/);
      if (match) cleanCode = match[1];
    }

    const team = await Team.findOne({ inviteCode: cleanCode });
    if (!team) {
      return res.status(404).json({ error: "Invalid or expired invite link" });
    }

    const alreadyMember =
      String(team.ownerId) === String(req.user._id) ||
      team.members.some((m) => String(m.userId) === String(req.user._id));

    if (!alreadyMember) {
      team.members.push({ userId: req.user._id, role: "member" });
      await team.save();
    }

    res.status(200).json({
      success: true,
      teamId: team._id,
      teamName: team.name,
    });
  } catch (error) {
    console.error("Join team error:", error.message);
    res.status(500).json({ error: "Failed to join team" });
  }
});

// POST /api/v1/teams/:teamId/leave — Team member voluntarily leaves a team
router.post("/:teamId/leave", requireAuth, async (req, res) => {
  try {
    const { teamId } = req.params;
    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ error: "Team not found" });

    if (String(team.ownerId) === String(req.user._id)) {
      return res.status(400).json({
        error:
          "As Team Leader, you cannot leave your own team. You can delete the team instead.",
      });
    }

    team.members = team.members.filter(
      (m) => String(m.userId) !== String(req.user._id),
    );
    await team.save();

    res.status(200).json({ success: true, teamName: team.name });
  } catch (error) {
    console.error("Leave team error:", error.message);
    res.status(500).json({ error: "Failed to leave team" });
  }
});

// DELETE /api/v1/teams/:teamId — Team Leader deletes the team and all its shared services
router.delete("/:teamId", requireAuth, async (req, res) => {
  try {
    const { teamId } = req.params;
    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ error: "Team not found" });

    if (String(team.ownerId) !== String(req.user._id)) {
      return res
        .status(403)
        .json({ error: "Only the Team Leader can delete this team" });
    }

    const teamProjects = await Project.find({ teamId: team._id })
      .select("_id")
      .lean();
    const projectIds = teamProjects.map((p) => p._id);

    if (projectIds.length > 0) {
      await RequestEvent.deleteMany({ projectId: { $in: projectIds } });
      await Project.deleteMany({ _id: { $in: projectIds } });
    }

    await Team.findByIdAndDelete(team._id);

    res.status(200).json({ success: true, deletedTeamId: teamId });
  } catch (error) {
    console.error("Delete team error:", error.message);
    res.status(500).json({ error: "Failed to delete team" });
  }
});

// POST /api/v1/teams/:teamId/rotate-invite — Team Leader generates a fresh invite link
router.post("/:teamId/rotate-invite", requireAuth, async (req, res) => {
  try {
    const team = await Team.findById(req.params.teamId);
    if (!team) return res.status(404).json({ error: "Team not found" });

    if (String(team.ownerId) !== String(req.user._id)) {
      return res
        .status(403)
        .json({ error: "Only the Team Leader can regenerate invite links" });
    }

    team.inviteCode = "inv_" + crypto.randomBytes(10).toString("hex");
    await team.save();

    res.status(200).json({ success: true, inviteCode: team.inviteCode });
  } catch (error) {
    res.status(500).json({ error: "Failed to rotate invite link" });
  }
});

// DELETE /api/v1/teams/:teamId/members/:memberId — Team Leader removes a member
router.delete("/:teamId/members/:memberId", requireAuth, async (req, res) => {
  try {
    const { teamId, memberId } = req.params;
    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ error: "Team not found" });

    if (String(team.ownerId) !== String(req.user._id)) {
      return res
        .status(403)
        .json({ error: "Only the Team Leader can remove members" });
    }

    if (String(team.ownerId) === memberId) {
      return res
        .status(400)
        .json({ error: "Team Leader cannot remove themselves" });
    }

    team.members = team.members.filter((m) => String(m.userId) !== memberId);
    await team.save();

    res.status(200).json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to remove team member" });
  }
});

export default router;
