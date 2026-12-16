import path from "node:path";
import { stat } from "node:fs/promises";

// These are leads, never verdicts. A runner may print arbitrary text. Keep only
// a category from an unstructured stream, never a command, URL or probe path.
const probes = {
  build: "Check the UI build output in this checkout and follow the project's build prerequisites.",
  service: "Check the service's readiness endpoint once with a short timeout on the test host. Inspect its startup log.",
  storage: "Time a small local read and write in the test host's scratch directory and check free space.",
  startup: "Time the configured runtime's version command and a minimal process start on the test host.",
  deadline: "Check the last completed case and time one runtime startup before investigating the slow suite.",
  attribution: "Locate the case in the runner's file report or suite source. Check per-file reporting before retrying by name.",
  assertion: "Reproduce the failing assertion in its suite and check consumers of the fix.",
};

export function failureKind(text) {
  if (/(?:missing|not (?:found|built)|ENOENT|cannot find|no such file|requires?).{0,100}(?:UI build|board build|apps[\\/]ui[\\/]dist)|(?:UI|board|apps[\\/]ui[\\/]dist).{0,100}(?:missing|not (?:found|built)|ENOENT|build first)|ui:build/iu.test(text)) return "build";
  if (/ECONNREFUSED|service.{0,80}(?:failed|never|not ready|timed? out)|readiness.{0,60}(?:failed|timeout)/iu.test(text)) return "service";
  if (/ENOSPC|EIO\b|(?:disk|storage|filesystem|file system).{0,60}(?:latency|slow|timed? out)/iu.test(text)) return "storage";
  if (/(?:slow|delay|timeout).{0,60}(?:startup|spawn)|(?:startup|spawn|process start).{0,60}(?:slow|delay|timeout|timed? out|failed|ENOENT)/iu.test(text)) return "startup";
  return null;
}

export async function diagnoseFailure({ failures, runner }, { projectRoot, instructions }) {
  const first = failures.find(f => failureKind(`${f.case} ${f.message ?? ""}`)) ?? failures[0];
  const symptoms = `${first?.case ?? ""} ${first?.message ?? ""}`;
  const kind = failureKind(symptoms) ?? (Object.hasOwn(probes, runner?.issue) ? runner.issue : null)
    ?? failureKind(runner?.message ?? "")
    ?? (runner?.outcome === "deadline-expired" ? "deadline" : first?.file ? "assertion" : "attribution");
  let probe = probes[kind];
  let buildPresent = null;
  // Probe only the known board entry point when it was named in the error.
  // It is ignored by git, so its appearance cannot change the ledger key.
  if (kind === "build" && /apps[\\/]ui[\\/]dist/iu.test(symptoms)) {
    const entry = "apps/ui/dist/index.html";
    buildPresent = await stat(path.join(projectRoot, entry)).then(info => info.isFile(), () => false);
    probe = `${entry} is ${buildPresent ? "present" : "missing"}. ${probe}`;
  }
  if (kind === "build" && buildPresent == null) probe += "If only an ignored artifact changes, retry with --failed --fresh.";
  if (instructions && kind !== "assertion") probe += ` See ${instructions}.`;
  return Object.freeze({ kind, case: first?.case ?? null, file: first?.file ?? null, probe, buildPresent });
}

export function renderDiagnosis(diagnosis) {
  return `# ${diagnosis.kind} · ${diagnosis.file ?? "suite unknown"} · ${diagnosis.case ?? "no case reported"} · ${diagnosis.probe}`;
}
