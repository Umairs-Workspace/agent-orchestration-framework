import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";


import { assertAdrId, diagramPaths, diagramsDir, findDiagramSources, PLAN_SUBJECT, planDiagramPaths, planRasterSvgPath, prototypeDiagramStem, RANGE_REF, readAdrTitle, readPrototypeBrief, renderDiagramBlock, RETIRED_LOOP_SUBJECT } from "../layout.mjs";


export function createDiagramExportCommand({ resolveWorkDiagrams, generatorFor, requireLocalCheckout, resolveItemExact, findBrowser, rasterizeSvg, planDirFor }) {

// diagram:export — `aof diagram export <ref> <ADR-NNN>` (milestone 133, ADR-004 §3, ADR-005). The
// architect has drawn one source file; export writes its SVG through the generator's adapter, then
// its PNG through a browser aof finds, and returns the exact block the architect pastes under the
// ADR. aof never edits `ARCHITECTURE.md` — the architect is its single writer (ADR-003 §3).
//
// A PNG FAILURE NEVER COSTS THE SVG (ADR-005 §4): the SVG is written first and never rolled back,
// and a PNG miss answers the partial envelope `{ written, block, png: { ok: false, code, fix } }`
// AND exits non-zero, so a script sees what landed and a shell sees the failure. The doctor lane
// keeps the item red until a node with a browser exports it.
//
// Every refusal is decided BEFORE the first write (ref → off → ADR id → heading → delivered →
// source → SVG shape), so a refused export leaves the tree exactly as it found it.




async function readText(file) {
  try {
    return await readFile(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
}

async function listNames(dir) {
  try {
    return await readdir(dir);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

const toPosix = (value) => value.replace(/\\/g, "/");

// THE SHARED TAIL (145): the source through the generator's `toSvg` — its shape refusals thrown
// before any write — then the SVG, then the PNG through a browser aof finds. Both subjects, the
// ADR and the loop, export through this one function rather than two copies of it. `keepSvg: false`
// (the loop) makes the SVG a scratch file the rasterizer reads and that is removed afterwards,
// whether the PNG landed or not.
async function exportSource({ generator, source, paths, diagrams, projectRoot, ctx, keepSvg = true }) {
  const abs = (rel) => path.resolve(projectRoot, rel);
  const svg = generator.toSvg(source);
  await mkdir(abs(paths.dir), { recursive: true });
  await writeFile(abs(paths.svg), svg, "utf8");
  try {
    const written = keepSvg ? [paths.svg] : [];
    if (!diagrams.formats.includes("png")) return { written };

    const browser = findBrowser({ configured: diagrams.browser, env: ctx.env ?? process.env });
    if (!browser.ok) return { written, png: { ok: false, code: browser.code, message: browser.message, fix: browser.fix } };
    const rendered = await rasterizeSvg({ ...(ctx.diagramRasterizer ?? {}), svgPath: abs(paths.svg), pngPath: abs(paths.png), browser });
    if (!rendered.ok) {
      const { ok, code, fix, exitCode, stderr } = rendered;
      return { written, png: { ok, code, fix, ...(exitCode === undefined ? {} : { exitCode, stderr }) } };
    }
    written.push(paths.png);
    return { written, png: { ok: true, rung: browser.rung, browser: toPosix(browser.path) } };
  } finally {
    if (!keepSvg) await rm(abs(paths.svg), { force: true });
  }
}

// A PROTOTYPE'S DIAGRAM (168/ADR-006) — the subject is the diagram's name, which is its stem, and a
// redraw REPLACES the picture: the export writes over the svg and png, and nothing keeps a copy.
// A delivered prototype is not refused — its wants can change, so its picture can too.
async function exportPrototype(item, name, diagrams, ctx) {
  const { projectRoot } = ctx.workspace;
  const stem = prototypeDiagramStem(name);
  if (readPrototypeBrief(await readText(path.join(item.dir, "PROTOTYPE.md")), name) == null) {
    throw commandError(`${item.ref} has no "### ${name}" heading under "## Diagrams" in its PROTOTYPE.md.`, "diagram-name-unknown", 404);
  }
  const generator = generatorFor(diagrams.generator);
  const paths = diagramPaths(toPosix(path.relative(projectRoot, item.dir)), stem, generator.sourceExt, diagrams.formats);
  let source;
  try {
    source = await readFile(path.resolve(projectRoot, paths.source), "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    throw commandError(`${paths.source} does not exist. Draw it first (aof diagram plan ${item.ref} ${name}).`, "diagram-source-missing", 404);
  }
  const block = renderDiagramBlock({ adrId: null, title: name, stem, sourceExt: generator.sourceExt, formats: diagrams.formats });
  const { written, png } = await exportSource({ generator, source, paths, diagrams, projectRoot, ctx });
  return { name, written, block, ...(png === undefined ? {} : { png }) };
}

const diagramExportCommand = {
  id: "diagram:export",
  input: {
    type: "object",
    properties: { ref: { type: "string" }, adr: { type: "string" } },
    required: ["ref", "adr"],
    additionalProperties: false,
  },

  // `ctx.diagramRasterizer` carries the rasterizer's injectables (`spawn`, `now`, `sleep`, `stat`,
  // `tmp`) and `ctx.env` the ladder's environment; a face passes neither, so the CLI uses the real
  // ones. That is what lets a suite drive the PNG step in-process with a fake browser.
  async run(input, ctx) {
    const { projectRoot, config, workDir } = ctx.workspace;
    const ref = typeof input.ref === "string" ? input.ref.trim() : "";
    if (input.adr === RETIRED_LOOP_SUBJECT) {
      throw commandError(`"${RETIRED_LOOP_SUBJECT}" is no longer a diagram subject (229/ADR-002 §5). Export an item's plan with \`aof diagram export ${ref} ${PLAN_SUBJECT}\`.`, "diagram-subject-retired", 404);
    }
    // A range's plan has no item folder (ADR-001 §1): it is exported from its own.
    const range = input.adr === PLAN_SUBJECT && RANGE_REF.test(ref);
    const item = range ? null : await resolveItemExact(ctx, ref);
    if (!range && !item) throw commandError(`No item resolves to ref "${ref}".`, "ref-not-found", 404);

    const diagrams = resolveWorkDiagrams(config);
    if (!diagrams.enabled) {
      throw commandError("Diagrams are off for this project (work.diagrams is unset, off, or invalid), so there is nothing to export.", "diagram-disabled", 409);
    }
    if (!range) requireLocalCheckout(item, ref);
    // 229/ADR-002 §5 — the plan subject: the drawn source in the plan's own folder, exported through
    // the same tail. A plan diagram is pasted into no document, so it carries no block, and a done
    // item's plan may still be drawn. Its one export is the PNG, whatever `work.diagrams.formats`
    // says (145 UAT): the SVG is the rasterizer's scratch.
    if (input.adr === PLAN_SUBJECT) {
      const planDir = range ? planDirFor({ workDir, range: ref }) : planDirFor({ itemDir: item.dir });
      const generator = generatorFor(diagrams.generator);
      const planPaths = planDiagramPaths(toPosix(path.relative(projectRoot, planDir)), generator.sourceExt);
      const paths = { ...planPaths, svg: planRasterSvgPath(planPaths) };
      let source;
      try {
        source = await readFile(path.resolve(projectRoot, paths.source), "utf8");
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        throw commandError(`${paths.source} does not exist. Draw it first (aof diagram plan ${ref} ${PLAN_SUBJECT}).`, "diagram-source-missing", 404);
      }
      return await exportSource({ generator, source, paths, diagrams: { ...diagrams, formats: ["png"] }, projectRoot, ctx, keepSvg: false });
    }
    if (item.type === "prototype") return await exportPrototype(item, input.adr, diagrams, ctx);
    assertAdrId(input.adr);
    const title = readAdrTitle(await readText(path.join(item.dir, "ARCHITECTURE.md")), input.adr);
    if (title == null) {
      throw commandError(`${item.ref} has no "## ${input.adr}" heading in its ARCHITECTURE.md.`, "diagram-adr-unknown", 404);
    }
    if (item.status === "done") {
      throw commandError(`${item.ref} is done, and a delivered ADR's diagram is immutable — a changed design is a new ADR.`, "diagram-item-delivered", 409);
    }

    const generator = generatorFor(diagrams.generator);
    const itemRel = toPosix(path.relative(projectRoot, item.dir));
    const relDir = diagramsDir(itemRel);
    const sources = findDiagramSources(await listNames(path.resolve(projectRoot, relDir)), input.adr, generator.sourceExt);
    if (sources.length === 0) {
      throw commandError(`${relDir} holds no ${input.adr}-*${generator.sourceExt} source to export. Draw it first (aof diagram plan).`, "diagram-source-missing", 404);
    }
    if (sources.length > 1) {
      throw commandError(
        `${relDir} holds ${sources.length} ${input.adr} sources — ${sources.map((source) => source.name).join(", ")}. An ADR has one diagram; remove the others.`,
        "diagram-source-ambiguous",
        409,
      );
    }
    const { stem } = sources[0];
    const paths = diagramPaths(itemRel, stem, generator.sourceExt, diagrams.formats);
    const source = await readFile(path.resolve(projectRoot, paths.source), "utf8");
    const block = renderDiagramBlock({ adrId: input.adr, title, stem, sourceExt: generator.sourceExt, formats: diagrams.formats });
    const { written, png } = await exportSource({ generator, source, paths, diagrams, projectRoot, ctx });
    return { written, block, ...(png === undefined ? {} : { png }) };
  },

  cli: {
    route: ["diagram", "export"],
    spec: {
      usage: "aof diagram export <ref> <ADR-NNN> [--json]\n       aof diagram export <ref|range> plan [--json]\n       aof diagram export <prototype ref> <name> [--json]",
    },

    argv: (positionals) => ({ ref: positionals[0], adr: positionals[1] }),

    // A PNG miss is a partial result AND a failure: the envelope still prints, the exit is non-zero.
    exit: (result) => (result.png != null && result.png.ok === false ? 1 : 0),

    render(result) {
      const lines = result.written.map((file) => `wrote ${file}`);
      if (result.png?.ok === false) {
        lines.push(`PNG not written (${result.png.code}) — ${result.png.message ?? result.png.fix}`);
        if (result.png.message) lines.push(`  ${result.png.fix}`);
      }
      if (result.block !== undefined) lines.push("", result.name ? `Paste this under the "### ${result.name}" brief:` : "Paste this under the ADR:", "", result.block);
      return lines.join("\n");
    },

    json: (result) => result,
  },
};

return { diagramExportCommand };
}
