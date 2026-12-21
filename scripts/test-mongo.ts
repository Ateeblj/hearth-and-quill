/**
 * Quick connectivity check against MONGODB_URI from .env.local
 * Usage: npx tsx --env-file=.env.local scripts/test-mongo.ts
 */
import mongoose from "mongoose";

async function main() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.error("MONGODB_URI is not set. Load .env.local first.");
    process.exit(1);
  }

  const safe = uri.replace(/\/\/.*@/, "//***@");
  console.log("Connecting to", safe, "...");

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
    console.log("OK — connected. Database:", mongoose.connection.name);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("FAILED:", err instanceof Error ? err.message : err);
    console.error(
      "\nTips:\n" +
        "  • Atlas → Network Access: allow your IP or 0.0.0.0/0\n" +
        "  • Confirm username/password in the URI\n" +
        "  • URI should look like mongodb+srv://user:pass@cluster.../dbname?retryWrites=true&w=majority",
    );
    process.exit(1);
  }
}

main();
