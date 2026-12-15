import fs from "node:fs";
import { createHash } from "node:crypto";
function offlineCache() {
  return {
    name: "farm-offline-cache",
    generateBundle(_, bundle) {
      const files = [
        "/",
        "/manifest.webmanifest",
        "/leaf.svg",
        "/icon-192.png",
        "/icon-512.png",
        "/meadow.png",
        ...["gcash", "maya", "paypal"].map((name) => "/wallets/" + name + ".svg"),
        ...fs.readdirSync("public/farm-items").filter(n=>n.endsWith(".png")).map(n=>"/farm-items/"+n),
        "/meadow-blossom.png",
        "/meadow-autumn.png",
        ...["plant", "harvest", "water", "wind"].map((n) => "/" + n + ".wav"),
        ...fs.readdirSync("public/models").map((n) => "/models/" + n),
        ...fs.readdirSync("public/plants").map((n) => "/plants/" + n),
        ...Object.keys(bundle)
          .filter((n) => /\.(css|js|woff2)$/.test(n))
          .map((n) => "/" + n),
      ];
      const digest = createHash("sha256").update(JSON.stringify(files));
      for (const name of files.filter((name) => name.startsWith("/models/")))
        digest.update(fs.readFileSync("public" + name));
      const version = digest.digest("hex").slice(0, 12);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: fs
          .readFileSync("scripts/service-worker.js", "utf8")
          .replace("VERSION_TOKEN", version)
          .replace("self.PRECACHE_TOKEN", JSON.stringify(files)),
      });
    },
  };
}
export default {
  plugins: [offlineCache()],
  server: {
    watch: { ignored: ["**/.tools/**", "**/.firebase/**", "**/*-debug.log"] },
  },
  build: {
    rollupOptions: {
      onwarn(warn, forward) {
        if (warn.code !== "MODULE_LEVEL_DIRECTIVE") forward(warn);
      },
    },
  },
};
