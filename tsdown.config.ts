import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/cli/index.ts"],
  bundle: true,
  splitting: false,
  sourcemap: true,
  format: "esm",
  platform: "node",
  external: [],
  noExternal: [],
});
