import "dotenv/config";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdir,
  mkdtemp,
  writeFile,
  unlink,
  rename,
  access,
} from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";

const run = promisify(execFile);
const db = "gymforge";
const base = path.join(process.env.LOCALAPPDATA || "", "GymForge");
const bin = path.join(
  base,
  "tools",
  "mongodb-database-tools-windows-x86_64-100.20.1",
  "bin",
);
const tool = (name) =>
  process.env.GYM_MONGO_TOOLS
    ? path.join(process.env.GYM_MONGO_TOOLS, name + ".exe")
    : path.join(bin, name + ".exe");
const binary =
  process.env.MONGOMS_SYSTEM_BINARY || path.resolve("../.cache/mongod.exe");
let stage = "configuration";
async function backup() {
  if (
    process.platform !== "win32" ||
    !process.env.LOCALAPPDATA ||
    process.env.MONGO_DB_NAME !== db
  )
    throw Error();
  const uri = process.env.MONGO_URI;
  const url = new URL(uri);
  if (
    !["mongodb:", "mongodb+srv:"].includes(url.protocol) ||
    !["", "/", "/gymforge"].includes(url.pathname)
  )
    throw Error();
  stage = "local MongoDB tools";
  await Promise.all(
    [binary, tool("mongodump"), tool("mongorestore")].map((file) =>
      access(file),
    ),
  );
  const root = path.join(base, "Backups");
  await mkdir(root, { recursive: true });
  const dir = await mkdtemp(
    path.join(root, new Date().toISOString().replace(/[:.]/g, "-") + "-"),
  );
  const partial = path.join(dir, "gymforge.unverified.gz");
  const final = path.join(dir, "gymforge.archive.gz");
  const config = path.join(base, path.basename(dir)+"-source.yml");
  stage = "Atlas dump (check Atlas network access and read permissions)";
  console.log("Backing up gymforge...");
  await writeFile(config, "uri: " + JSON.stringify(uri) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  try {
    await run(
      tool("mongodump"),
      [
        "--config=" + config,
        "--db=" + db,
        "--gzip",
        "--archive=" + partial,
        "--quiet",
      ],
      { windowsHide: true, timeout: 600000 },
    );
  } finally {
    await unlink(config);
  }
  stage = "temporary local MongoDB";
  console.log("Testing restore on an isolated local server...");
  const local = await MongoMemoryServer.create({
    binary: { systemBinary: binary, version: "7.0.24" },
    instance: { ip: "127.0.0.1", storageEngine: "wiredTiger" },
  });
  try {
    const target = local.getUri();
    if (!target.startsWith("mongodb://127.0.0.1:")) throw Error();
    stage = "restore verification";
    await run(
      tool("mongorestore"),
      [
        "--uri=" + target,
        "--gzip",
        "--archive=" + partial,
        "--stopOnError",
        "--quiet",
      ],
      { windowsHide: true, timeout: 600000 },
    );
    const client = new mongoose.mongo.MongoClient(target);
    try {
      await client.connect();
      const copy = client.db(db);
      const collections = await copy
        .listCollections({}, { nameOnly: true })
        .toArray();
      const users = await copy.collection("users").countDocuments();
      if (!users || !collections.some((c) => c.name === "gyms")) throw Error();
      console.log("Restored collections:", collections.length, "Users:", users);
    } finally {
      await client.close();
    }
  } finally {
    await local.stop();
  }
  await rename(partial, final);
  console.log("RESTORE VERIFIED", final);
}
backup().catch(() => {
  console.error(
    "Backup failed during " + stage + ". Do not proceed with initialization.",
  );
  process.exitCode = 1;
});
