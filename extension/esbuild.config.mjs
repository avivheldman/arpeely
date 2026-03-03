import { build, context } from "esbuild";
import { cpSync } from "fs";

cpSync("sidepanel/sidepanel.html", "dist/sidepanel/sidepanel.html", { recursive: true });
cpSync("sidepanel/sidepanel.css", "dist/sidepanel/sidepanel.css", { recursive: true });
cpSync("icons", "dist/icons", { recursive: true });
cpSync("manifest.json", "dist/manifest.json");

const options = {
  entryPoints: [
    "src/content.js",
    "src/background.js",
    "src/sidepanel/sidepanel.js",
  ],
  bundle: true,
  outdir: "dist",
  format: "iife",
  target: "chrome120",
  logLevel: "info",
};

const isWatch = process.argv.includes("--watch");

if (isWatch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log("Watching for changes...");
} else {
  await build(options);
}
