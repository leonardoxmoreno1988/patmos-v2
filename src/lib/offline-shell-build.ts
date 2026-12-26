import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

/** Routes whose code a cold offline start needs. */
const SHELL_ROUTES = /src\/routes\/(?:__root|offline-shell|leer\.\$libro\.\$cap|en\.read\.\$libro\.\$cap)\.tsx/;

/**
 * Emits sw.js into the client build with the files the reader needs: the entry and reader route
 * chunks with their static imports, plus stylesheets. Lazy features (Ask Patmos and its markdown
 * stack) are left out. The cache version changes whenever any of those hashed names does.
 */
export function offlineShellPlugin(): Plugin {
  return {
    name: "patmos:offline-shell",
    apply: "build",
    applyToEnvironment: (environment) => environment.name === "client",
    generateBundle(_options, bundle) {
      const files = new Set<string>();
      const add = (fileName: string) => {
        const chunk = bundle[fileName];
        if (files.has(fileName) || chunk?.type !== "chunk") return;
        files.add(fileName);
        chunk.imports.forEach(add);
      };
      for (const output of Object.values(bundle)) {
        if (output.type === "asset") {
          if (output.fileName.endsWith(".css")) files.add(output.fileName);
        } else if (output.isEntry || output.moduleIds.some((id) => SHELL_ROUTES.test(id))) {
          add(output.fileName);
        }
      }
      const precache = JSON.stringify([...files].sort().map((file) => `/${file}`));
      const template = readFileSync("scripts/sw-template.js", "utf8");
      const version = createHash("sha256").update(template + precache).digest("hex").slice(0, 12);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: template.replace("__VERSION__", version).replace("__PRECACHE__", () => precache),
      });
    },
  };
}
