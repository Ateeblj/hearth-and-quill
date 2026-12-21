// scripts/make-admin.ts
/**
 * Promote a user to the admin role.
 * Usage: npm run admin:promote -- user@example.com
 */
import * as dotenv from "dotenv";
// Load environment variables (including .env.local if present)
if (process.env.NODE_ENV !== "production") {
  // Prefer .env.local for development, fall back to .env
  const envPath = require("fs").existsSync(".env.local") ? ".env.local" : ".env";
  dotenv.config({ path: envPath });
}
import { connectMongo } from "@/lib/mongodb";
import { UserModel } from "@/lib/models";

async function promote(email: string) {
  if (!email) {
    console.error("❌ Provide an e‑mail address as the first argument.");
    console.error("   Example: npm run admin:promote -- admin@example.com");
    process.exit(1);
  }

  await connectMongo();

  const user = await UserModel.findOne({ email }).exec();
  if (!user) {
    console.error(`❌ No user found with e‑mail ${email}`);
    process.exit(1);
  }

  user.role = "admin";
  await user.save();

  console.log(`✅ User ${email} has been promoted to admin.`);
  process.exit(0);
}

// Entry point – argv[2] is the email after the "--" separator.
const [, , ...args] = process.argv;
promote(args[0]).catch((e) => {
  console.error("�� Unexpected error:", e);
  process.exit(1);
});
