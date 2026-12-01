// test/work/doctor-auto-approve-lane.test.mjs — story 215, task 03, rule 2
// (03_an-operator-finds-and-adopts-the-opt-in.feature): `aof work doctor` names a workspace whose
// lanes would stop on a claude prompt, before a loop is started. Driven through the REAL CLI over a
// real git checkout whose `.mcp.json` declares portal-api and aspire, with claude's config in the
// fixture's own home (`AOF_TEST_CLAUDE_HOME`).
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { PORTAL_MCP, autoApprovePortal } from "./auto-approve-command.test.mjs";

const FULL = { trust: true, mcpServers: { enable: ["aspire"], decline: ["portal-api"] } };

function findingsOf(p) {
  const result = p.cli(["work", "doctor", "--json"]);
  let parsed;
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    assert.fail(`work doctor --json did not emit JSON.\nstdout: ${result.stdout}\nstderr: ${result.stderr}`);
  }
  return (parsed.findings ?? []).filter((finding) => finding.code === "auto-approve-undeclared");
}

export const doctorAutoApproveLaneTests = [
  ...[
    { label: "does not trust the portal, no opt-in", projects: () => ({}), optIn: undefined, expect: (p, found) => {
      assert.equal(found.length, 1);
      assert.equal(found[0].severity, "warn");
      assert.ok(found[0].message.includes(p.root) && found[0].message.includes("aof work auto-approve --trust"), found[0].message);
    } },
    { label: "trusts the portal and decides neither server, no opt-in", projects: (root) => ({ [root]: { hasTrustDialogAccepted: true } }), optIn: undefined, expect: (_p, found) => {
      assert.equal(found.length, 1);
      assert.equal(found[0].severity, "warn");
      assert.match(found[0].message, /portal-api, aspire are undecided/u);
    } },
    { label: "trusts the portal and decides neither server, opt-in enables aspire", projects: (root) => ({ [root]: { hasTrustDialogAccepted: true } }), optIn: { trust: true, mcpServers: { enable: ["aspire"] } }, expect: (_p, found) => {
      assert.equal(found.length, 1);
      assert.equal(found[0].severity, "warn");
      assert.match(found[0].message, /portal-api is undecided/u);
      assert.doesNotMatch(found[0].message, /aspire/u, "aspire is the opt-in's");
    } },
    { label: "trusts the portal, enables aspire, disables portal-api, no opt-in", projects: (root) => ({ [root]: { hasTrustDialogAccepted: true, enabledMcpjsonServers: ["aspire"], disabledMcpjsonServers: ["portal-api"] } }), optIn: undefined, expect: (_p, found) => {
      assert.deepEqual(found, []);
    } },
    { label: "does not trust the portal, opt-in decides both servers", projects: () => ({}), optIn: FULL, expect: (_p, found) => {
      assert.deepEqual(found, []);
    } },
  ].map(({ label, projects, optIn, expect }) => ({
    name: `215 task03 outline — the doctor warns before a loop is started [${label}]`,
    run: async () => {
      const p = await autoApprovePortal({ mcp: PORTAL_MCP, claudeProjects: {}, ...(optIn === undefined ? {} : { local: { work: { loop: { autoApprove: optIn } } } }) });
      try {
        await writeFile(p.claudeConfigPath, JSON.stringify({ hasCompletedOnboarding: true, projects: projects(p.root) }));
        expect(p, findingsOf(p));
      } finally {
        await p.cleanup();
      }
    },
  })),
  {
    // A machine where claude has never run has no config, and no claude to stop: the lane is silent.
    name: "215 task03 — the doctor is silent on a machine with no claude config",
    run: async () => {
      const p = await autoApprovePortal({ mcp: PORTAL_MCP });
      try {
        assert.deepEqual(findingsOf(p), []);
      } finally {
        await p.cleanup();
      }
    },
  },
];
