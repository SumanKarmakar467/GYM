import { createHash, randomBytes } from "node:crypto";
export const digest = (value) => createHash("sha256").update(value).digest("hex");
export const nonce = () => randomBytes(32).toString("hex");
export const active = (user) =>
  user?.accountStatus === "active" && ["owner", "customer", "trainer"].includes(user.role);
