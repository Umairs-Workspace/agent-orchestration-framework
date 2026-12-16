import path from "node:path";
import { createApplication } from "aof/application";
import { runWorkStreamCase } from "../../golden/fixtures/work-stream/run-case.mjs";
import { materialise } from "./baseline-store.mjs";
import { captureScenario, compareCapture, normalisedCapture, openScenario } from "./harness.mjs";

// Only successful pure reads use the application's own parser, invocation and renderers.
// next and find report paths relative to the process cwd. They, a refusal, an explicit exit probe, doctor, any write and all later observations use the CLI.
// In particular an observation never inherits a process that performed the write.
function pureRead({ entry }) {
  return entry.mode === "read" && !entry.exit && !entry.observe &&
    ["list", "doc"].includes(entry.argv[0]);
}

async function read(app, subject, argv) {
  const { command, rest } = app.cli.resolveRoute(argv);
  const { cli } = command;
  const options = app.cli.parseSpecArgv(rest, cli.spec, command.id);
  const workspace = await app.loadWorkspace(subject);
  const result = await app.invoke(command.id, await cli.argv(options._, options), { workspace });
  const face = { positionals: options._, options, now: "2026-01-16T12:00:00.000Z" };
  const rendered = options.json ? JSON.stringify(cli.json(result, face), null, 2) : cli.render(result, face);
  return { status: cli.exit?.(result, face) ?? 0, stdout: rendered === null ? "" : rendered + "\n", stderr: "" };
}

export async function captureWorkStream(lane, scenario, {
  store, driver = "application", onLaunch, tempParent,
} = {}) {
  // Baseline writers and the original process path remain available for independent comparisons.
  if (driver === "process") {
    const env = { ...process.env, AOF_WORK_STREAM_STORE: store };
    onLaunch?.(scenario.steps[0].argv);
    const capture = captureScenario(lane, scenario, { env, tempParent });
    // Every observed CLI command has its own recorded argv. A seed starts only the driver.
    const [{ envelope }] = JSON.parse(capture.steps);
    if (envelope.argv.length) onLaunch?.(envelope.argv);
    for (const [key, body] of capture.tree) {
      if (key.startsWith("project/observation-") && key.endsWith("/command.json")) onLaunch?.(JSON.parse(body).argv);
    }
    return capture;
  }
  const fixture = openScenario(scenario, tempParent);
  try {
    const home = path.join(fixture.home, "subject");
    const env = { ...process.env, AOF_WORK_STREAM_STORE: store, AOF_GLOBAL_HOME: home, AOF_TEST_CLAUDE_HOME: home };
    const application = createApplication({ env });
    try {
      const [step] = scenario.steps;
      const [family, id] = step.argv;
      const envelope = await runWorkStreamCase({
        family, id, project: fixture.project, globalHome: fixture.home, store, application,
        read: pureRead(scenario) ? read : undefined, onLaunch,
      });
      return normalisedCapture(fixture.finish([{ ...step, exit: 0, envelope }]));
    } finally { await application.close(); }
  } finally { fixture.dispose(); }
}

export async function assertWorkStream(lanes, lane, scenario, store, driver) {
  const ids = { laneId: lane.id, scenarioId: scenario.id };
  const expected = materialise({ lanes, ...ids });
  if (expected.missing) throw Error(expected.missing);
  const actual = await captureWorkStream(lane, scenario, { store, driver });
  const comparison = compareCapture({ expected, actual, ...ids });
  if (!comparison.passed) throw Error(comparison.report);
}
