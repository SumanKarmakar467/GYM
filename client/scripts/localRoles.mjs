import { fork } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { fileURLToPath } from "node:url";

// Opt in only on the workstation with a private, ignored account file.
export function localRoles() {
  const file = new URL("../../.cache/local-roles.json", import.meta.url);
  if (process.env.ENABLE_LOCAL_ROLE_WORKSPACE!=="true"||!existsSync(file)) return;
  const emails = JSON.parse(readFileSync(file, "utf8")).map(({ email }) => email);
  return {
    name: "local-role-workspace",
    apply: "serve",
    config: () => ({ define: { "import.meta.env.VITE_LOCAL_ROLE_EMAILS": JSON.stringify(emails) } }),
    configureServer(vite) {
      let child, ready;
      function start() {
        return new Promise((resolve, reject) => {
          child = fork(fileURLToPath(new URL("../../server/scripts/localRoles.js", import.meta.url)), [], {
            env: { ...process.env, NODE_ENV: "test" },
            execArgv: [],
          });
          child.once("message", ({ port }) => resolve(port));
          child.once("error", reject);
          child.once("exit", () => {
            ready = null;
            reject(Error("Local workspace stopped"));
          });
        });
      }
      vite.httpServer?.once("close", () => {
        if (child?.connected) child.disconnect();
      });
      vite.middlewares.use("/__local-gym", async (req, res) => {
        if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress) ||
            !req.url.startsWith("/api/")) return res.writeHead(404).end();
        const unavailable = () => res.writeHead(503, { "Content-Type": "application/json" })
          .end(JSON.stringify({ message: "Local gym unavailable. Please retry." }));
        try {
          const port = await (ready ??= start());
          const headers = { ...req.headers };
          // Use separate cookie names so the regular API session stays isolated.
          headers.cookie = (headers.cookie || "").split(/;\s*/)
            .filter((c) => /^local_gymforge_(access|refresh|pending)=/.test(c))
            .map((c) => c.slice(6)).join("; ");
          const upstream = request({ host: "127.0.0.1", port, path: req.url, method: req.method, headers }, (reply) => {
            const cookies = reply.headers["set-cookie"];
            if (cookies) reply.headers["set-cookie"] = cookies.map((c) =>
              c.replace(/^gymforge_/, "local_gymforge_").replace("Path=/", "Path=/__local-gym"));
            res.writeHead(reply.statusCode, reply.headers);
            reply.pipe(res);
          });
          upstream.on("error", unavailable);
          req.pipe(upstream);
        } catch {
          unavailable();
        }
      });
    },
  };
}
