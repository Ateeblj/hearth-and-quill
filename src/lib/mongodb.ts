import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  lastError: Error | null;
  failedAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache ?? {
  conn: null,
  promise: null,
  lastError: null,
  failedAt: 0,
};

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

const FAILURE_COOLDOWN_MS = 10_000;

/**
 * Connect to MongoDB. Safe to call multiple times — reuses the existing connection.
 */
export async function connectMongo(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI ?? MONGODB_URI;
  if (!uri) {
    throw new Error(
      "Missing MONGODB_URI. Copy .env.example to .env.local and set your Atlas connection string.",
    );
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (cached.lastError && Date.now() - cached.failedAt < FAILURE_COOLDOWN_MS) {
    throw cached.lastError;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    };

    cached.promise = mongoose.connect(uri, opts).then((m) => {
      cached.lastError = null;
      cached.failedAt = 0;
      const safe = uri.replace(/\/\/.*@/, "//***@");
      console.log("[mongo] Connected to", safe);
      return m;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    cached.conn = null;
    cached.lastError = e instanceof Error ? e : new Error("MongoDB connection failed");
    cached.failedAt = Date.now();
    throw e;
  }

  return cached.conn;
}

export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export default connectMongo;
