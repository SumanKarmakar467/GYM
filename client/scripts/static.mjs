import { createServer } from "vite";
import { readFile, writeFile, readdir } from "node:fs/promises";
const vite = await createServer({
  configFile: false,
  appType: "custom",
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  oxc: { jsx: { runtime: "automatic" } },
});
try {
  const { render } = await vite.ssrLoadModule("/scripts/static.jsx");
  const shell = await readFile("dist/index.html", "utf8");
  const files = await readdir("dist/assets");
  const styles = files
    .filter(
      (x) =>
        x.endsWith(".css") && /^(PublicShell|style|crimson|internal)-/.test(x),
    )
    .map((x) => '<link rel="stylesheet" href="/assets/' + x + '">')
    .join("");
  await writeFile("dist/spa.html", shell);
  for (const path of ["/", "/login", "/register"]) {
    const css =
      path === "/" ? styles.replace(/<link [^>]*internal-[^>]+>/g, "") : styles;
    const html = render(path).replaceAll("<form", "<form inert");
    const route = path === "/" ? "index" : path.slice(1);
    await writeFile(
      "dist/" + route + ".html",
      shell
        .replace("</head>", css + "</head>")
        .replace(
          '<div id="root">',
          () => '<div id="public-preview">' + html + '</div><div id="root">',
        ),
    );
  }
} finally {
  await vite.close();
}
