import mongoose from "mongoose";

const requestEventSchema = new mongoose.Schema({
  projectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Project",
    required: true,
    index: true,
  },
  release: { type: String, default: "unknown", index: true },
  method: { type: String, required: true },
  rawPath: { type: String, required: true },
  normalizedRoute: { type: String, required: true, index: true },
  statusCode: { type: Number, required: true },
  responseTime: { type: Number, required: true },
  errorFingerprint: { type: String, default: null, index: true },
  errorMessage: { type: String, default: null },
  errorStack: { type: String, default: null },
  timestamp: { type: Date, default: Date.now, index: true },
});

// Compound indexes for fast deploy comparison & route percentile queries
requestEventSchema.index({ projectId: 1, release: 1, normalizedRoute: 1 });
requestEventSchema.index({ projectId: 1, timestamp: -1 });

// Auto-expire raw logs after 14 days to keep MongoDB storage lean
requestEventSchema.index(
  { timestamp: 1 },
  { expireAfterSeconds: 60 * 60 * 24 * 14 },
);

export default mongoose.model("RequestEvent", requestEventSchema);
