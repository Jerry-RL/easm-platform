import mongoose from "mongoose";

const scanRawResultSchema = new mongoose.Schema(
  {
    taskId: { type: String, required: true, index: true },
    clueId: { type: String, index: true },
    step: { type: String, required: true },
    target: { type: String, required: true },
    results: { type: mongoose.Schema.Types.Mixed, default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

scanRawResultSchema.index({ target: 1, step: 1 });

export const ScanRawResult =
  mongoose.models.ScanRawResult ||
  mongoose.model("ScanRawResult", scanRawResultSchema);

const fingerprintSnapshotSchema = new mongoose.Schema(
  {
    assetId: { type: String, required: true, index: true },
    taskId: { type: String, index: true },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    capturedAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

fingerprintSnapshotSchema.index({ assetId: 1, capturedAt: -1 });

export const FingerprintSnapshot =
  mongoose.models.FingerprintSnapshot ||
  mongoose.model("FingerprintSnapshot", fingerprintSnapshotSchema);
