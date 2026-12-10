import dotenv from "dotenv";
dotenv.config();

const requiredVars = ["MONGO_URI", "CLERK_SECRET_KEY"];
for (const key of requiredVars) {
  if (!process.env[key]) {
    console.warn(`[Warning] Missing environment variable: ${key}`);
  }
}

export const env = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  mongoUri: process.env.MONGO_URI || "mongodb://localhost:27017/mauli-mess-erp",
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  clerkSecretKey: process.env.CLERK_SECRET_KEY,
  clerkPublishableKey: process.env.CLERK_PUBLISHABLE_KEY,
  clerkWebhookSecret: process.env.CLERK_WEBHOOK_SECRET,
};
