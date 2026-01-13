import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";

const outdir = "dist";
await mkdir(outdir, { recursive: true });

const args = process.argv.slice(2);
const watch = args.includes("--watch");
const minify = args.includes("--minify");
const sourcemap = !args.includes("--no-sourcemap");
const metafile = args.includes("--metafile");

try {
  const buildOptions = {
    entryPoints: ["js/game.js"],
    bundle: true,
    outfile: `${outdir}/game.bundle.js`,
    format: "iife",
    globalName: "HeatWaveGame",
    platform: "browser",
    target: ["firefox115"],
    sourcemap,
    minify,
    metafile,
    logLevel: "info",
  };

  // Only add watch if enabled
  if (watch) {
    buildOptions.watch = {};
  }

  const result = await build(buildOptions);

  if (metafile && result.metafile) {
    await writeFile(
      `${outdir}/bundle-metafile.json`,
      JSON.stringify(result.metafile, null, 2),
      "utf8"
    );
    console.log(`Metafile written to ${outdir}/bundle-metafile.json`);
  }

  if (watch) {
    console.log("Watching for changes...");
  } else {
    console.log("Build complete.");
  }
} catch (err) {
  console.error(err);
  process.exit(1);
}
