// Bundles src/ into the single main.js that Obsidian loads.
import { build } from "esbuild";

await build({
  entryPoints: ["src/plugin.js"],
  outfile: "main.js",
  bundle: true,
  format: "cjs",
  external: ["obsidian", "child_process", "fs", "path", "@codemirror/state"],
  target: "es2021",
  charset: "utf8",
  banner: { js: "/* Generated from src/ by `npm run build`. Do not edit. */" },
  footer: { js: "module.exports = module.exports.default;" },
  logLevel: "info",
});
