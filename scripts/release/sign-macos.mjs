#!/usr/bin/env node
// milestone 28 / story 01 (ADR-005) — macOS codesign -> notarize the standalone binary.
//
// LOAD-BEARING ORDERING (ADR-005, RESEARCH §4): postject injection (Story
// 00's build-sea.mjs) MUST run BEFORE this script — injecting the SEA blob
// breaks any existing signature, so the binary this script receives is the
// UNSIGNED, already-injected artifact. This script does NOT re-invoke
// build-sea.mjs; it only signs what it is given. The CI workflow's job
// ordering (build -> THIS script) is what makes that structurally obvious
// (see .github/workflows/release.yml's macos job: "build (inject)" step
// precedes "sign (codesign)").
//
// Apple issues tickets for standalone binaries but does not let you staple
// them. Gatekeeper retrieves this ticket online. The ZIP is for submission
// only; the released binary and sidecar names do not change.
//
// Secrets are CI-held (secret NAMES only, no material here):
//   AOF_MACOS_DEVELOPER_ID_IDENTITY   — "Developer ID Application: Name (TEAMID)"
//   AOF_MACOS_NOTARY_KEY_ID / AOF_MACOS_NOTARY_ISSUER_ID / AOF_MACOS_NOTARY_KEY_PATH
//     (an App Store Connect API key — provisioned onto the runner by the
//     workflow from a secret, never committed)
//
//   node scripts/release/sign-macos.mjs --file <path/to/aof-macos-arm64>
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

function parseArgs(argv) {
  const options = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--file" && argv[i + 1]) {
      options.file = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  if (!options.file) {
    throw new Error("sign-macos.mjs requires --file <path/to/artifact>");
  }
  return options;
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`sign-macos.mjs: required secret-sourced env var ${name} is not set.`);
  }
  return value;
}

function step(label, fn) {
  console.log(`\n=== ${label} ===`);
  fn();
  console.log(`--- done: ${label} ---`);
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!existsSync(options.file)) {
    throw new Error(`artifact not found: ${options.file}. ` +
      `This script must run AFTER Story 00's postject injection (build-sea.mjs) — ` +
      `injection must precede codesign, never the reverse (ADR-005).`);
  }

  const identity = requireEnv("AOF_MACOS_DEVELOPER_ID_IDENTITY");
  const keyId = requireEnv("AOF_MACOS_NOTARY_KEY_ID");
  const issuerId = requireEnv("AOF_MACOS_NOTARY_ISSUER_ID");
  const keyPath = requireEnv("AOF_MACOS_NOTARY_KEY_PATH");

  // 1. codesign — hardened runtime + timestamp, mandatory for notarization.
  step("codesign --options runtime --timestamp (hardened runtime)", () => {
    execFileSync(
      "codesign",
      ["--sign", identity, "--options", "runtime", "--timestamp", "--force", options.file],
      { stdio: "inherit" }
    );
  });

  step("codesign --verify --deep --strict", () => {
    execFileSync("codesign", ["--verify", "--deep", "--strict", options.file], { stdio: "inherit" });
  });

  // 2. Submit a temporary ZIP outside stage/; never upload it as a release asset.
  const submissionDir = mkdtempSync(path.join(tmpdir(), "aof-notary-"));
  const zipPath = path.join(submissionDir, "submission.zip");
  try {
    step("ditto (zip for notarization submission)", () => {
      execFileSync("ditto", ["-c", "-k", "--keepParent", options.file, zipPath], { stdio: "inherit" });
    });

    step("xcrun notarytool submit --wait", () => {
      const result = execFileSync(
        "xcrun",
        ["notarytool", "submit", zipPath, "--key", keyPath, "--key-id", keyId, "--issuer", issuerId, "--wait", "--output-format", "json"],
        { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }
      );
      const { id, status } = JSON.parse(result);
      if (status !== "Accepted") {
        throw new Error(`Apple notarization was not accepted (status: ${status ?? "unknown"}; submission: ${id ?? "unknown"}).`);
      }
      console.log(`Apple notarization accepted (submission: ${id}).`);
    });
  } finally {
    rmSync(submissionDir, { recursive: true, force: true });
  }

  console.log(`\nmacOS codesign + notarization complete (online ticket): ${options.file}`);
}

main();
