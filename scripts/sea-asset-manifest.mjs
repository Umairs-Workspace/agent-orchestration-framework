// milestone 28 / story 00 (ADR-001/ADR-003) — the asset-manifest generator.
//
// Walks the runtime directory-asset trees (the methodology package's assets/** — chore 207:
// packages/acd/assets — core's own assets/** — its hooks — and ui/dist/**) into the flat file
// lists the SEA sidecar build copies
// verbatim beside the binary (ADR-003: directory assets are not a SEA `assets`
// map primitive — RESEARCH §1 — so the build recipe ships them as an on-disk
// sidecar tree the asset-base seam's SEA branch reads with a plain
// readdir/readFile, the SAME shape as its dev branch).
//
// A pure function over real trees: generateAssetManifest(repoRoot) returns
// { bundle: string[], core: string[], ui: string[] } — POSIX-style relative paths, sorted.
// Consumed by:
//   - scripts/build-sea.mjs (copies every listed file into the sidecar dir)
//   - test/bundle/bundle-asset-manifest-complete.test.mjs (fitness #4 — a set-equality
//     over the manifest's output vs the real trees, so nothing is silently
//     omitted from the binary)
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { workspaceDirectory } from './workspace-paths.mjs';
import { INTEGRATIONS } from 'aof/integrations';
import { PRACTICES } from 'aof/practices';
import { METHODOLOGY } from 'aof/methodology';

// Recursively list every FILE under `dir`, returned as POSIX-style paths
// relative to `dir`, sorted. Symlinks are treated as regular files/dirs via
// statSync (not lstatSync) — matches the plain readdirSync/readFileSync walk
// the asset-base seam performs at runtime.
function walkFiles(dir) {
  const out = [];
  function recurse(current) {
    for (const name of readdirSync(current).sort()) {
      const full = path.join(current, name);
      const st = statSync(full);
      if (st.isDirectory()) {
        recurse(full);
      } else if (st.isFile()) {
        out.push(path.relative(dir, full).split(path.sep).join("/"));
      }
    }
  }
  recurse(dir);
  return out.sort();
}

// generateAssetManifest(repoRoot) -> { bundle: string[], core: string[], ui: string[] }
//   bundle — every file under the methodology package's assets/, relative to it
//            (e.g. "bundle.json", "commands/next.md"); the packaged `bundle/` sidecar.
//   core   — every file under the locked aof owner's own assets/ (its hooks, chore 207);
//            the packaged `assets/` sidecar.
//   ui     — every file under the locked @aof/ui owner's dist/, relative to it
//            (e.g. "index.html", "assets/index.js").
export function generateAssetManifest(repoRoot) {
  const uiDistDir = path.join(workspaceDirectory(repoRoot, '@aof/ui'), 'dist');
  return {
    bundle: walkFiles(methodologyAssetDir(repoRoot)),
    core: walkFiles(coreAssetDir(repoRoot)),
    ui: walkFiles(uiDistDir),
  };
}

// The two asset roots the manifest's `bundle` and `core` lists are relative to.
export function methodologyAssetDir(repoRoot) {
  return path.join(workspaceDirectory(repoRoot, METHODOLOGY.assets.package), 'assets');
}

export function coreAssetDir(repoRoot) {
  return path.join(workspaceDirectory(repoRoot, 'aof'), 'assets');
}

// generatePackageAssetManifest(repoRoot, contributors?) -> [{ name, sidecar, from, files }]
//   one entry per registered integration, then per registered practice (179/ADR-004 §4), that
//   contributes bundle assets (169/ADR-004): `from` is
//   the package's own assets/ directory, `files` every file under it, and `sidecar` the directory
//   under the packaged `bundle/` sidecar the asset-base seam reads it from
//   (`packages/<package basename>`).
// A workspace package that reads its own assets at run time, not as a bundle fragment: @aof/work's
// board templates (219/ADR-006), which `aof work board init` copies into a project.
const RUNTIME_ASSET_PACKAGES = Object.freeze([{ assets: { package: "@aof/work" } }]);

export function generatePackageAssetManifest(repoRoot, integrations = [...INTEGRATIONS, ...PRACTICES, ...RUNTIME_ASSET_PACKAGES]) {
  return integrations.filter((integration) => integration.assets?.package).map((integration) => {
    const name = integration.assets.package;
    const from = path.join(workspaceDirectory(repoRoot, name), 'assets');
    return { name, sidecar: `packages/${name.split('/').pop()}`, from, files: walkFiles(from) };
  });
}
