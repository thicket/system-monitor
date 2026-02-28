import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/cli/index.ts"],
  outDir: "dist/cli",
  bundle: true,
  splitting: false,
  sourcemap: true,
  format: "esm",
  platform: "node",
  outExtension: ".mjs",
  external: [],
  noExternal: [],
});
