// milestone 133 / story 01 / task 01 — the layout module owns the diagram's folder, its stem, its
// brief and its link block (ADR-003). Pure over text and paths: every case below hands the module
// its input and reads its answer, and nothing touches the disk.
import assert from "node:assert/strict";
import {
  diagramFile,
  diagramLibrariesDir,
  diagramPaths,
  diagramsDir,
  globalDiagramLibrariesDir,
  diagramStem,
  planDiagramPaths,
  planRasterSvgPath,
  parseDiagramLinks,
  prototypeDiagramStem,
  readDiagramBrief,
  readPrototypeBrief,
  renderDiagramBlock,
} from "@aof/diagrams/layout";

const refusal = (fn) => {
  try {
    fn();
  } catch (error) {
    return error.code;
  }
  return null;
};

const doc = (...lines) => lines.join("\n");

const BLOCK_INPUT = {
  adrId: "ADR-002",
  title: "the generator seam",
  stem: "ADR-002-generator-seam",
  sourceExt: ".html",
  formats: ["svg", "png"],
};

export const diagramLayoutTests = [
  {
    name: "170: the diagram, library and loop paths are forward-slashed with no trailing slash, in linear time on a long run of slashes",
    run: () => {
      assert.equal(diagramsDir("a\\b//"), "a/b/diagrams");
      assert.equal(diagramLibrariesDir("C:\\proj\\"), "C:/proj/.aof/diagrams/libraries");
      assert.equal(globalDiagramLibrariesDir("/home/u/.aof/"), "/home/u/.aof/diagrams/libraries");
      assert.equal(planDiagramPaths("w/07/execution/", ".html").dir, "w/07/execution");
      // CodeQL js/polynomial-redos: `/\/+$/` was quadratic on a long run of `/` not at the end.
      const started = Date.now();
      assert.equal(diagramsDir(`${"/".repeat(100_000)}x`), `${"/".repeat(100_000)}x/diagrams`);
      assert.ok(Date.now() - started < 1000, "a long run of slashes is not polynomial");
    },
  },
  {
    name: "133/01 task 01: the stem grammar — ADR-NNN plus a lowercase slug of at most 48 characters",
    run: () => {
      assert.equal(diagramStem("ADR-002", "generator-seam"), "ADR-002-generator-seam");
      assert.equal(diagramStem("ADR-010", "a"), "ADR-010-a");
      assert.equal(refusal(() => diagramStem("ADR-2", "generator-seam")), "diagram-adr-invalid");
      assert.equal(refusal(() => diagramStem("adr-002", "generator-seam")), "diagram-adr-invalid");
      assert.equal(refusal(() => diagramStem("ADR-002", "Generator-Seam")), "diagram-slug-invalid");
      assert.equal(refusal(() => diagramStem("ADR-002", "-seam")), "diagram-slug-invalid");
      assert.equal(refusal(() => diagramStem("ADR-002", "seam/../x")), "diagram-slug-invalid");
      assert.equal(refusal(() => diagramStem("ADR-002", "a".repeat(49))), "diagram-slug-invalid");
      assert.equal(diagramStem("ADR-002", "a".repeat(48)), `ADR-002-${"a".repeat(48)}`);
    },
  },
  {
    name: "133/01 task 01: the paths sit in the item's own diagrams folder, forward-slashed on every OS",
    run: () => {
      const expected = {
        dir: "wiki/work/133_milestone_x/diagrams",
        source: "wiki/work/133_milestone_x/diagrams/ADR-002-generator-seam.html",
        svg: "wiki/work/133_milestone_x/diagrams/ADR-002-generator-seam.svg",
        png: "wiki/work/133_milestone_x/diagrams/ADR-002-generator-seam.png",
      };
      assert.deepEqual(diagramPaths("wiki/work/133_milestone_x", "ADR-002-generator-seam", ".html", ["svg", "png"]), expected);
      const svgOnly = diagramPaths("wiki/work/133_milestone_x", "ADR-002-generator-seam", ".html", ["svg"]);
      assert.equal("png" in svgOnly, false, "with formats [svg] the answer has no png key");
      assert.deepEqual(diagramPaths("wiki\\work\\133_milestone_x", "ADR-002-generator-seam", ".html", ["svg", "png"]), expected);
    },
  },
  {
    name: "133/01 task 01: the brief is the prose under the ADR's own Diagram heading",
    run: () => {
      const rows = [
        [doc("## ADR-002 — seam", "### Diagram", "Draw the seam.", "## ADR-003 — x"), "Draw the seam."],
        [doc("## ADR-002 — seam", "### Diagram", "Draw it.", "", "![a](diagrams/ADR-002-s.svg)", "after"), "Draw it."],
        [doc("## ADR-002 — seam", "### Consequences", "none", "## ADR-003 — x", "### Diagram", "not mine"), null],
        [doc("## ADR-002 — seam", "### Diagram", "", "## ADR-003 — x"), null],
        [doc("## ADR-003 — x", "### Diagram", "other ADR"), null],
      ];
      for (const [text, brief] of rows) {
        assert.equal(readDiagramBrief(text, "ADR-002"), brief, JSON.stringify(text));
      }
      assert.equal(readDiagramBrief(doc("## ADR-2 — no", "### Diagram", "x"), "ADR-002"), null, "## ADR-2 is not ADR-002");
    },
  },
  {
    name: "133/01 task 01: the link block is exactly the shape ADR-003 §3 prints",
    run: () => {
      assert.equal(
        renderDiagramBlock(BLOCK_INPUT),
        "![ADR-002 — the generator seam](diagrams/ADR-002-generator-seam.svg)\n\n"
          + "Source: [ADR-002-generator-seam.html](diagrams/ADR-002-generator-seam.html) · PNG: [ADR-002-generator-seam.png](diagrams/ADR-002-generator-seam.png)",
      );
      const svgOnly = renderDiagramBlock({ ...BLOCK_INPUT, formats: ["svg"] });
      assert.ok(svgOnly.endsWith("Source: [ADR-002-generator-seam.html](diagrams/ADR-002-generator-seam.html)"));
      assert.equal(svgOnly.includes("· PNG:"), false);
    },
  },
  {
    name: "133/01 task 01: a rendered block parses back to every target it wrote, under its own ADR",
    run: () => {
      const text = doc("# Architecture", "", "## ADR-002 — seam", "", "Some prose.", "", renderDiagramBlock(BLOCK_INPUT), "");
      const links = parseDiagramLinks(text);
      assert.deepEqual(links, [
        { adr: "ADR-002", stem: "ADR-002-generator-seam", target: "diagrams/ADR-002-generator-seam.svg", line: 7, kind: "image" },
        { adr: "ADR-002", stem: "ADR-002-generator-seam", target: "diagrams/ADR-002-generator-seam.html", line: 9, kind: "link" },
        { adr: "ADR-002", stem: "ADR-002-generator-seam", target: "diagrams/ADR-002-generator-seam.png", line: 9, kind: "link" },
      ]);
    },
  },
  {
    name: "133/01 task 01: links outside diagrams/ are not diagram links, and a link outside an ADR is still reported",
    run: () => {
      const text = doc("![z](diagrams/ADR-009-z.svg)", "## ADR-001 — a", "[x](../SPEC.md)", "![y](mocks/a.png)");
      assert.deepEqual(parseDiagramLinks(text), [
        { adr: null, stem: "ADR-009-z", target: "diagrams/ADR-009-z.svg", line: 1, kind: "image" },
      ]);
    },
  },
  {
    name: "133/01 task 01: a link QUOTED in an inline code span is not a link",
    run: () => {
      const text = doc("## ADR-001 — a", "A relative `![](diagrams/x.svg)` resolves against the board URL. ![real](diagrams/ADR-001-r.svg)");
      assert.deepEqual(parseDiagramLinks(text).map((link) => link.target), ["diagrams/ADR-001-r.svg"]);
    },
  },
  {
    name: "133/01 task 01: a block SHOWN in a fenced example is not a link, and a non-ADR heading closes the section",
    run: () => {
      const text = doc("## ADR-003 — layout", "```markdown", renderDiagramBlock(BLOCK_INPUT), "```", "## Fitness functions", "![f](diagrams/ADR-004-f.svg)");
      assert.deepEqual(parseDiagramLinks(text), [
        { adr: null, stem: "ADR-004-f", target: "diagrams/ADR-004-f.svg", line: 8, kind: "image" },
      ]);
    },
  },
  {
    name: "133/04 task 03 (@finding-F-133-02): the layout admits one diagram file name, and nothing outside the folder",
    run: () => {
      for (const ext of [".html", ".svg", ".png"]) {
        assert.deepEqual(diagramFile("wiki/work/07_milestone_m", `ADR-002-seam${ext}`), {
          name: `ADR-002-seam${ext}`,
          stem: "ADR-002-seam",
          ext,
          path: `wiki/work/07_milestone_m/diagrams/ADR-002-seam${ext}`,
        });
      }
      for (const name of ["ADR-002-seam.js", "ADR-002.svg", "../SPEC.md", "x/ADR-002-seam.svg", "ADR-2-seam.svg", "ADR-002-Seam.svg", "", null]) {
        assert.equal(diagramFile("wiki/work/07_milestone_m", name), null, String(name));
      }
    },
  },
  {
    name: "229/01 task02: the plan diagram's paths have the same home, forward-slashed and project-relative, for an item and a range",
    run: () => {
      const paths = planDiagramPaths("wiki\\work\\07_milestone_m\\execution\\", ".html");
      assert.deepEqual(paths, {
        dir: "wiki/work/07_milestone_m/execution",
        plan: "wiki/work/07_milestone_m/execution/plan.json",
        source: "wiki/work/07_milestone_m/execution/plan.html",
        png: "wiki/work/07_milestone_m/execution/plan.png",
      }, "the PNG is the one export; no SVG is kept (145 UAT)");
      assert.equal(planRasterSvgPath(paths), "wiki/work/07_milestone_m/execution/.plan.raster.svg", "the rasterizer's scratch SVG has the same home");
      assert.deepEqual(planDiagramPaths("wiki/work/execution/228-230", null), {
        dir: "wiki/work/execution/228-230",
        plan: "wiki/work/execution/228-230/plan.json",
        png: "wiki/work/execution/228-230/plan.png",
      }, "a range's plan sits in its own folder, and needs no generator to be named");
    },
  },
  // milestone 168 / story 02 (ADR-006) — a prototype's diagram: the brief under `### <name>` in
  // `## Diagrams`, the stem the name itself, and a block titled by the name alone.
  {
    name: "168/02 a prototype's brief is the prose under its ### <name> heading inside ## Diagrams",
    run: () => {
      const rows = [
        [doc("## Diagrams", "", "### data-flow", "", "rows flow into the ledger", "", "### screens", "the screens"), "data-flow", "rows flow into the ledger"],
        [doc("## Diagrams", "### data-flow", "rows", "", "![data-flow](diagrams/data-flow.svg)", "after"), "data-flow", "rows"],
        [doc("## Diagrams", "### empty", "<!-- nothing yet -->", "### next", "x"), "empty", ""],
        [doc("## Diagrams", "### data-flow", "rows"), "screens", null],
        [doc("## Shortcuts", "### data-flow", "not a diagram", "## Diagrams", "### other", "x"), "data-flow", null],
        [doc("## Intent", "x"), "data-flow", null],
      ];
      for (const [text, name, brief] of rows) assert.equal(readPrototypeBrief(text, name), brief, JSON.stringify(text));
      assert.equal(prototypeDiagramStem("data-flow"), "data-flow", "the stem is the name");
      assert.equal(refusal(() => prototypeDiagramStem("ADR-001")), "diagram-slug-invalid");
      assert.equal(diagramPaths("wiki/work/169_prototype_x", "data-flow", ".html", ["svg", "png"]).svg, "wiki/work/169_prototype_x/diagrams/data-flow.svg");
    },
  },
  {
    name: "168/02 a prototype's block is titled by the name alone and parses back to every target",
    run: () => {
      const block = renderDiagramBlock({ adrId: null, title: "data-flow", stem: "data-flow", sourceExt: ".html", formats: ["svg", "png"] });
      assert.equal(block, "![data-flow](diagrams/data-flow.svg)\n\nSource: [data-flow.html](diagrams/data-flow.html) · PNG: [data-flow.png](diagrams/data-flow.png)");
      const written = [...block.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1]).sort();
      assert.deepEqual(parseDiagramLinks(`## Diagrams\n\n${block}\n`).map((link) => link.target).sort(), written);
    },
  },
];

