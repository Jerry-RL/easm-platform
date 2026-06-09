import mongoose from "mongoose";
import config from "../config/index.js";

let isConnected = false;

export const connectMongo = async () => {
  if (!config.mongodbUri) {
    console.warn("MONGODB_URI not set, skipping MongoDB connection");
    return null;
  }

  if (isConnected) {
    return mongoose.connection;
  }

  mongoose.set("strictQuery", true);
  await mongoose.connect(config.mongodbUri);
  isConnected = true;
  console.log("MongoDB connected");
  return mongoose.connection;
};

export const disconnectMongo = async () => {
  if (isConnected) {
    await mongoose.disconnect();
    isConnected = false;
  }
};

export default mongoose;
