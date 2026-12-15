import mongoose from "mongoose";

const teamMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: ["leader", "member"],
      default: "member",
    },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const teamSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  inviteCode: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  members: { type: [teamMemberSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Team", teamSchema);
