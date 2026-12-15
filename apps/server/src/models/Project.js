import mongoose from "mongoose";

const projectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  apiKeyHash: { type: String, required: true, unique: true, index: true },
  keyPrefix: { type: String, required: true },
  webhookUrl: { type: String, default: null },

  // Ownership & Workspace Isolation
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true,
  },
  teamId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Team",
    default: null,
    index: true,
  },

  // Guest Sandbox Isolation (ephemeral 24h session scoped to browser token)
  guestToken: {
    type: String,
    default: null,
    index: true,
  },
  expiresAt: {
    type: Date,
    default: null,
    index: { expires: 0 },
  },

  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Project", projectSchema);
