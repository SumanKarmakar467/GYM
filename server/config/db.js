import dns from "node:dns";
import mongoose from "mongoose";

const configureMongoSrvDns = () => {
  if (!process.env.MONGO_URI?.startsWith("mongodb+srv://")) {
    return;
  }

  const configuredServers = String(process.env.MONGO_DNS_SERVERS || "")
    .split(",")
    .map((server) => server.trim())
    .filter(Boolean);

  const currentServers = dns.getServers();
  const shouldUseFallback =
    configuredServers.length > 0 ||
    (process.env.NODE_ENV !== "production" &&
      currentServers.length > 0 &&
      currentServers.every((server) => server.startsWith("127.")));

  if (!shouldUseFallback) {
    return;
  }

  dns.setServers(configuredServers.length > 0 ? configuredServers : ["1.1.1.1", "8.8.8.8"]);
};

export function poolOptions(env = process.env) {
  function integer(name, fallback, min, max) {
    const n = Number(env[name] ?? fallback);
    if (!Number.isInteger(n) || n < min || n > max) throw Error("Invalid " + name);
    return n;
  }
  const maxPoolSize = integer("MONGO_POOL_MAX", 15, 1, 100);
  return {
    maxPoolSize, minPoolSize: integer("MONGO_POOL_MIN", 0, 0, maxPoolSize),
    maxIdleTimeMS: 60000, maxConnecting: 2, connectTimeoutMS: 5000,
    waitQueueTimeoutMS: integer("MONGO_WAIT_MS", 3000, 100, 15000),
    socketTimeoutMS: integer("MONGO_SOCKET_MS", 30000, 5000, 120000),
  };
}

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required");
  }

  configureMongoSrvDns();

  const uriBeforeQuery = process.env.MONGO_URI.split("?")[0];
  const hostPathStart = uriBeforeQuery.indexOf("/", uriBeforeQuery.indexOf("://") + 3);
  const uriPath = hostPathStart >= 0 ? uriBeforeQuery.slice(hostPathStart + 1) : "";
  const dbName = process.env.MONGO_DB_NAME || (uriPath ? undefined : "gymforge");

  await mongoose.connect(process.env.MONGO_URI, {
    ...(dbName ? { dbName } : {}),
    serverSelectionTimeoutMS: 5000,
    ...poolOptions(),
  });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") {
    await mongoose.disconnect();
    throw Error("GymForge needs a replica set or sharded cluster");
  }
  console.log("MongoDB connected");
};

export default connectDB;
