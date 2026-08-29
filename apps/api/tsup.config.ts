import { defineConfig } from "tsup";
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  target: "node22",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  // Bundle workspace packages into the output; leave npm deps external.
  noExternal: ["@noticefox/shared", "@noticefox/db"],
  external: ["mysql2"],
});
