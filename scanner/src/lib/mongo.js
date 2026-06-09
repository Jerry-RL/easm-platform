import mongoose from "mongoose";
import config from "../config.js";

let isConnected = false;

export const connectMongo = async () => {
  if (!config.mongodbUri) {
    console.warn("[scanner] MONGODB_URI not set, raw results will not be saved");
    return;
  }

  if (isConnected) return;

  await mongoose.connect(config.mongodbUri);
  isConnected = true;
  console.log("[scanner] MongoDB connected");
};

const scanRawResultSchema = new mongoose.Schema(
  {
    taskId: { type: String, index: true },
    clueId: String,
    step: { type: String, required: true },
    target: { type: String, required: true },
    results: { type: mongoose.Schema.Types.Mixed, default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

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

export const FingerprintSnapshot =
  mongoose.models.FingerprintSnapshot ||
  mongoose.model("FingerprintSnapshot", fingerprintSnapshotSchema);

export const saveRawResult = async (data) => {
  if (!isConnected) return null;
  return ScanRawResult.create(data);
};

export const saveFingerprintSnapshot = async (assetId, taskId, data) => {
  if (!isConnected) return null;
  return FingerprintSnapshot.create({ assetId, taskId, data, capturedAt: new Date() });
};

export const disconnectMongo = async () => {
  if (isConnected) {
    await mongoose.disconnect();
    isConnected = false;
  }
};
