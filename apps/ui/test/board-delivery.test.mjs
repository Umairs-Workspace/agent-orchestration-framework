import assert from "node:assert/strict";
import test from "node:test";
import { BOARD_EPOCH, withBoardApp, findAll, visibleTextOf } from "./support/board-app-harness.mjs";

function milestone(ref, delivery, fields = {}) {
  return { ref, delivery, type: "milestone", status: "not-started", title: `Export ${ref}`,
    parent: null, dir: `/fixture/${ref}`, slug: `export-${ref}`, ...fields };
}

// Drive the actual board, substituting only the HTTP responses. The unprojected
// list has no method. A missing opt-in header therefore fails these checks.
async function withDeliveryBoard(run) {
  const data = {
    items: [
      milestone("12", "spec", { status: "in-progress" }),
      milestone("13", "acceptance-criteria"),
      milestone("14", "acceptance-criteria", { title: "Legacy" }),
      milestone("15", null, { reportedBy: "worker", syncedAt: new Date(BOARD_EPOCH - 600_000).toISOString() }),
      milestone("later", "spec", { number: null, backlog: "exports" }),
      milestone("16", "spec", { archived: true, status: "done" }),
    ],
    summary: { count: 3, activeIds: ["D1", "D2", "D3"], assumptionIds: ["D1"] },
  };
  const prior = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const { pathname, searchParams } = new URL(url);
    const projected = new Headers(init.headers).get("X-AOF-Delivery") === "1";
    if (pathname === "/api/work/list") {
      const rows = data.items.filter(item => !item.archived || searchParams.has("includeArchived"));
      return Response.json({ items: projected ? rows : rows.map(({delivery, ...row}) => row), stalenessSeconds: 300 });
    }
    const ref = searchParams.get("ref");
    if (pathname === "/api/work/doc") {
      const doc = searchParams.get("doc");
      if (doc === "SPEC") return Response.json({ ref, doc, present: true, body: "# Export\n## Acceptance\nVisible rows",
        decisionSummary: projected ? data.summary : undefined });
      if (doc === "DECISIONS") return Response.json({ ref, doc, present: true, body: "## D1 · Sort order\nCheck descending rows" });
      return Response.json({ ref, doc, present: false, body: "" });
    }
    if (pathname === "/api/work/run-status") return Response.json({ ref, runs: [] });
    return Response.json({}, { status: 404 });
  };
  try {
    await withBoardApp({ url: "http://127.0.0.1" }, app => run(app, data));
  } finally {
    globalThis.fetch = prior;
  }
}

async function click(app, name) {
  const button = findAll(app.tree(), node => node.type === "button" &&
    (node.props?.["aria-label"] === name || visibleTextOf(node).trim() === name))[0];
  assert.ok(button && !button.props.disabled, `enabled button ${name}`);
  await button.props.onClick();
  await app.flush();
}

test("236/02 E1–E3 · direct work, empty ACD, legacy and stale remote rows", () =>
  withDeliveryBoard(async app => {
    const direct = app.overviewCard("12").text;
    assert.match(direct, /Spec/);
    assert.match(direct, /in-progress/);
    assert.doesNotMatch(direct, /0\s*\/\s*0|not started|0 stories/);
    assert.match(app.overviewCard("13").text, /Acceptance criteria.*Awaiting refinement/);
    assert.match(app.overviewCard("14").text, /Acceptance criteria/);
    assert.match(app.overviewCard("15").text, /Delivery unavailable/);
    assert.ok(app.overviewCard("15").badge);
    await app.openMilestone("13");
    assert.match(app.detail().text, /Acceptance criteria.*Refine/);
  }));

test("236/02 · delivery survives backlog, stream and archive locations", () =>
  withDeliveryBoard(async app => {
    const backlog = findAll(app.tree(), node => node.type === "li" && visibleTextOf(node).includes("Export later"))[0];
    assert.match(visibleTextOf(backlog), /Spec/);
    assert.match(app.overviewCard("12").text, /Spec/);
    assert.equal(app.overviewCard("16"), null);
    await click(app, "Show archived items");
    assert.match(app.overviewCard("16").text, /archived.*Spec.*accepted/);
  }));

test("236/02 E4 · a keyboard button reaches D1 without putting decision prose in the summary", () =>
  withDeliveryBoard(async (app, data) => {
    data.items[0].status = "not-started";
    await app.sync();
    await app.openMilestone("12");
    assert.match(app.detail().text, /Spec.*3 decisions.*1 outstanding assumption.*D1.*Build/);
    assert.doesNotMatch(app.detail().text, /Sort order|descending rows/);
    assert.doesNotMatch(visibleTextOf(app.tree()), /No stories|0 stories/);
    assert.match(app.docRegion().markdownHtml, /Visible rows/);
    await click(app, "View decision D1");
    assert.match(app.docRegion().markdownHtml, /D1 · Sort order/);
  }));

test("236/02 E5 · sync retains the selected milestone after escalation", () =>
  withDeliveryBoard(async (app, data) => {
    await app.openMilestone("12");
    data.items[0].delivery = "acceptance-criteria";
    await app.sync();
    assert.equal(app.detail().title, "Export 12");
    assert.match(app.detail().text, /Acceptance criteria/);
    await click(app, "‹ Work items");
    assert.match(app.overviewCard("12").text, /Acceptance criteria/);
  }));

test("236/02 E6 · unavailable decisions can retry in place and no register offers no action", () =>
  withDeliveryBoard(async (app, data) => {
    data.summary = null;
    await app.openMilestone("12");
    assert.match(app.detail().text, /Decisions unavailable/);
    assert.doesNotMatch(app.detail().text, /0 outstanding/);
    data.summary = { count: 0, activeIds: [], assumptionIds: [] };
    await click(app, "Retry decisions");
    assert.equal(app.detail().title, "Export 12");
    assert.match(app.detail().text, /0 decisions.*0 outstanding assumptions/);
    assert.ok(!app.tabs().includes("DECISIONS"));
  }));
