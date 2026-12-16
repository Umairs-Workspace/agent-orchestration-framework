import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { defaultApplication as app } from "aof/default-application";

export const archiveGuidance = {
  decisions: ["archive downloads", "replace archive connector"],
  paths: ["src/archive"], phases: ["refine", "build"],
  mechanical: "Validate the request shape.", judgement: "Does the peer support batch requests?",
  rule: "Check the supplier independently before choosing a batch API.",
  question: "What did we learn directly from the supplier?",
  claim: "The supplier accepts batch downloads.",
};

export async function archiveProject(body) {
  const projectRoot = await mkdtemp(path.join(os.tmpdir(), "aof-archive-"));
  const workDir = path.join(projectRoot, "work");
  const file = p => path.join(projectRoot, p);
  const write = async (p, content) => {
    await mkdir(path.dirname(file(p)), { recursive: true });
    await writeFile(file(p), content);
  };
  const read = p => readFile(file(p), "utf8");
  const config = { name: "archive", version: "2", runtimes: ["claude", "codex"], work: { dir: "./work" },
    memory: { backend: "none" }, resources: [], packages: [] };
  const ctx = { workspace: { projectRoot, workDir, config }, env: {} };
  const act = (action, options = {}) => app.invoke("guardrail", { action, source: "01/R1", guidance: true, ...options }, ctx);
  const propose = async (overrides = {}) => {
    await write("review.json", JSON.stringify({
      source: "01/R1", approach: "guidance", scope: "Archive imports", wording: "You copied our own manifest.",
      cause: "Assumed a peer API.", rationale: "Shape tests cannot prove interoperability.",
      guidance: { ...archiveGuidance, ...overrides },
    }));
    return act("propose", { input: "review.json" });
  };
  const approve = async overrides => {
    const { revision } = await propose(overrides);
    await act("approve", { revision });
    return revision;
  };
  try {
    await write(".aof/aof.config.json", JSON.stringify(config));
    await write("work/01_milestone_archive/RETROSPECTIVE.md", [
      "### R1 · Archive peer contract",
      "- **Kind:** mistake · **Area:** architecture · **Stage:** refine · **Owner:** architect · **Promoted to:** none",
      "- **What happened:** Our own manifest was copied into a test double.",
    ].join("\n"));
    await body({ projectRoot, workDir, ctx, read, write, file, act, propose, approve });
  } finally {
    await rm(projectRoot, { recursive: true, force: true, maxRetries: 3 });
  }
}
