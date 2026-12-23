import { work as _workServices } from "./support/work-services.mjs";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const nextWork = _workServices.nextWork;

// ----------------------------------------------------------- fixture builder ----
//
// Mirrors test/work/work.test.mjs: a `frontmatter()` helper with status flags and
// inline `depends` lists, building a temp-dir stream whose folder NAMES carry
// identity (NN_type_slug) and whose record docs carry status + depends.

function frontmatter(fields) {
  const body = Object.entries(fields)
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? `[${value.join(", ")}]` : value}`)
    .join("\n");
  return `---\n${body}\n---\n`;
}

// A driver spec: { number, type?, slug?, status, depends?, stories? }.
// `stories` is an array of { number, slug?, status } authored under stories/.
async function buildStream(drivers) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-next-"));
  const work = path.join(root, "work");

  for (const d of drivers) {
    const type = d.type ?? "milestone";
    const slug = d.slug ?? `${type}-${d.number}`;
    const dir = path.join(work, `${d.number}_${type}_${slug}`);
    await mkdir(dir, { recursive: true });

    // A parentless STORY is a top-level item too — its record doc is STORY.md, and it is a
    // legal `depends:` target, so the fixture must be able to author one.
    const doc = type === "uat" ? "SESSION.md" : type === "story" ? "STORY.md" : "SPEC.md";
    await writeFile(
      path.join(dir, doc),
      frontmatter({
        type,
        number: d.number,
        slug,
        status: d.status,
        created: "2026-01-01",
        updated: "2026-01-02",
        ...(d.depends ? { depends: d.depends } : {}),
      }),
    );

    if (type === "milestone" && Array.isArray(d.stories)) {
      for (const s of d.stories) {
        const sSlug = s.slug ?? `story-${s.number}`;
        const sDir = path.join(dir, "stories", `${s.number}_story_${sSlug}`);
        await mkdir(sDir, { recursive: true });
        await writeFile(
          path.join(sDir, "STORY.md"),
          frontmatter({
            type: "story",
            number: s.number,
            slug: sSlug,
            status: s.status,
            created: "2026-01-01",
            updated: "2026-01-02",
            parent: d.number,
          }),
        );
      }
    }
  }

  return { root, work };
}

async function withStream(drivers, body) {
  const { root, work } = await buildStream(drivers);
  try {
    return await body(work);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

// ------------------------------------------------------------------- tests ----

export const orderWorkTests = [
  // ============================================================================
  // 00_next-actionable.feature
  // ============================================================================

  // Scenario: the next item is the first not-done milestone whose dependency is done
  {
    name: "work/next: next is the first not-done milestone whose dependency is done (m00 done, m01 ready)",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "not-started", depends: ["00"] },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "01");
          assert.equal(next.type, "milestone");
        },
      ),
  },

  // Scenario: a not-done milestone is drilled into its first not-done story
  {
    name: "work/next: a not-done milestone is drilled into its first not-done story (00/00)",
    run: () =>
      withStream(
        [
          {
            number: "00",
            status: "in-progress",
            stories: [{ number: "00", status: "not-started" }],
          },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "00/00");
          assert.equal(next.type, "story");
        },
      ),
  },

  // Scenario: a milestone is drilled to its first not-done story, skipping done ones
  {
    name: "work/next: drilling skips done stories (00/00 done, 00/01 not done -> 00/01)",
    run: () =>
      withStream(
        [
          {
            number: "00",
            status: "in-progress",
            stories: [
              { number: "00", status: "done" },
              { number: "01", status: "not-started" },
            ],
          },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "00/01");
          assert.equal(next.type, "story");
        },
      ),
  },

  // Scenario: a milestone whose stories are all done is itself actionable, to accept
  {
    name: "work/next: milestone in-review with all stories done is itself ready to accept",
    run: () =>
      withStream(
        [
          {
            number: "00",
            status: "in-review",
            stories: [
              { number: "00", status: "done" },
              { number: "01", status: "done" },
            ],
          },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "00");
          assert.equal(next.type, "milestone");
        },
      ),
  },

  // Scenario: a not-done milestone that has no stories is itself actionable, to break down
  {
    name: "work/next: a not-started milestone with no stories is itself ready to break down",
    run: () =>
      withStream([{ number: "00", status: "not-started" }], async (work) => {
        const next = await nextWork(work);
        assert.equal(next.state, "ready");
        assert.equal(next.ref, "00");
        assert.equal(next.type, "milestone");
      }),
  },

  // Scenario: a ready uat session is itself the actionable item
  {
    name: "work/next: a ready uat session is itself the item, not drilled into stories",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "done" },
          { number: "02", type: "uat", status: "not-started", depends: ["00", "01"] },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "02");
          assert.equal(next.type, "uat");
        },
      ),
  },

  // Scenario: selection is strictly by number — earlier not-done driver chosen over a later one
  {
    name: "work/next: selection is strictly by number (both not-started, deps done -> 00)",
    run: () =>
      withStream(
        [
          { number: "00", status: "not-started" },
          { number: "01", status: "not-started" },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "00");
          assert.equal(next.type, "milestone");
        },
      ),
  },

  // Scenario: a done driver is skipped and the next not-done driver is selected
  {
    name: "work/next: a done driver is skipped, the next not-done driver is selected (m01 in-progress -> 01)",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "in-progress", depends: ["00"] },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "01");
          assert.equal(next.type, "milestone");
        },
      ),
  },

  // Scenario: the stream is done when every driver is done
  {
    name: "work/next: the stream is done when every driver is done",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "done", depends: ["00"] },
          { number: "02", type: "uat", status: "done", depends: ["00", "01"] },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "done");
        },
      ),
  },

  // --- Scenario Outline: the verdict and reported ref follow the selection rule ---

  // Row: m00 done, m01 not-started (deps done) -> ready 01 milestone
  {
    name: "work/next: outline row [m00 done, m01 not-started] -> ready 01 milestone",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "not-started", depends: ["00"] },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "01");
          assert.equal(next.type, "milestone");
        },
      ),
  },

  // Row: m00 in-progress, story 00/00 not done -> ready 00/00 story
  {
    name: "work/next: outline row [m00 in-progress, 00/00 not done] -> ready 00/00 story",
    run: () =>
      withStream(
        [
          {
            number: "00",
            status: "in-progress",
            stories: [{ number: "00", status: "not-started" }],
          },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "00/00");
          assert.equal(next.type, "story");
        },
      ),
  },

  // Row: m00 in-progress, 00/00 done, 00/01 not done -> ready 00/01 story
  {
    name: "work/next: outline row [m00 in-progress, 00/00 done, 00/01 not done] -> ready 00/01 story",
    run: () =>
      withStream(
        [
          {
            number: "00",
            status: "in-progress",
            stories: [
              { number: "00", status: "done" },
              { number: "01", status: "not-started" },
            ],
          },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "00/01");
          assert.equal(next.type, "story");
        },
      ),
  },

  // Row: m00 in-review, all its stories done -> ready 00 milestone
  {
    name: "work/next: outline row [m00 in-review, all stories done] -> ready 00 milestone",
    run: () =>
      withStream(
        [
          {
            number: "00",
            status: "in-review",
            stories: [{ number: "00", status: "done" }],
          },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "00");
          assert.equal(next.type, "milestone");
        },
      ),
  },

  // Row: m00 not-started, no stories -> ready 00 milestone
  {
    name: "work/next: outline row [m00 not-started, no stories] -> ready 00 milestone",
    run: () =>
      withStream([{ number: "00", status: "not-started" }], async (work) => {
        const next = await nextWork(work);
        assert.equal(next.state, "ready");
        assert.equal(next.ref, "00");
        assert.equal(next.type, "milestone");
      }),
  },

  // Row: uat 02 ready, the milestones it accepts done -> ready 02 uat
  {
    name: "work/next: outline row [uat 02 ready, milestones it accepts done] -> ready 02 uat",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "done" },
          { number: "02", type: "uat", status: "not-started", depends: ["00", "01"] },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "02");
          assert.equal(next.type, "uat");
        },
      ),
  },

  // Row: every driver done -> done
  {
    name: "work/next: outline row [every driver done] -> done",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "done", depends: ["00"] },
        ],
        async (work) => {
          const next = await nextWork(work);
          assert.equal(next.state, "done");
        },
      ),
  },

  // ============================================================================
  // 01_blocked-and-range.feature
  // ============================================================================

  // Scenario: a scoped item whose dependency is unmet is reported blocked
  {
    name: "work/next: scoped 01 with m00 in-progress reports blocked, names 00 in waitingOn",
    run: () =>
      withStream(
        [
          { number: "00", status: "in-progress" },
          { number: "01", status: "not-started", depends: ["00"] },
        ],
        async (work) => {
          const next = await nextWork(work, "01");
          assert.equal(next.state, "blocked");
          assert.equal(next.ref, "01");
          assert.ok(next.waitingOn.includes("00"));
        },
      ),
  },

  // Regression: a `depends:` edge naming a PARENTLESS STORY resolves. Milestone 78 declares
  // `depends: [52, 53, 79]` where 79 is the parentless story `79_story_committed-loop-graph`.
  // The walk resolved dep numbers over DRIVERS only, so 79 read as null, a satisfied edge
  // scored unmet, and 78 was blocked on a story that was already done — while `validate`,
  // widened earlier for this same pair, called the edge fine. Both now share `isDependTarget`.
  {
    name: "work/next: a dependency naming a done parentless story is met (m01 deps story 00 -> not blocked)",
    run: () =>
      withStream(
        [
          { number: "00", type: "story", slug: "standalone", status: "done" },
          {
            number: "01",
            status: "not-started",
            depends: ["00"],
            stories: [{ number: "00", status: "not-started" }],
          },
        ],
        async (work) => {
          const next = await nextWork(work, "01");
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "01/00");
        },
      ),
  },

  // …and the other half: widening WHAT a number may name must not make an unfinished one met.
  {
    name: "work/next: a dependency naming an unfinished parentless story still blocks (waitingOn [00])",
    run: () =>
      withStream(
        [
          { number: "00", type: "story", slug: "standalone", status: "in-progress" },
          {
            number: "01",
            status: "not-started",
            depends: ["00"],
            stories: [{ number: "00", status: "not-started" }],
          },
        ],
        async (work) => {
          const next = await nextWork(work, "01");
          assert.equal(next.state, "blocked");
          assert.equal(next.ref, "01");
          assert.deepEqual(next.waitingOn, ["00"]);
        },
      ),
  },

  // Scenario: a blocked driver lists every unmet dependency in waitingOn
  {
    name: "work/next: blocked driver lists every unmet dependency (m02 deps 00&01 both not done -> [00,01])",
    run: () =>
      withStream(
        [
          { number: "00", status: "not-started" },
          { number: "01", status: "not-started" },
          { number: "02", status: "not-started", depends: ["00", "01"] },
        ],
        async (work) => {
          const next = await nextWork(work, "02");
          assert.equal(next.state, "blocked");
          assert.equal(next.ref, "02");
          assert.deepEqual(next.waitingOn, ["00", "01"]);
        },
      ),
  },

  // Scenario: waitingOn names only the unmet dependencies, not the satisfied ones
  {
    name: "work/next: waitingOn names only unmet deps (00 done, 01 not done -> [01])",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "not-started" },
          { number: "02", status: "not-started", depends: ["00", "01"] },
        ],
        async (work) => {
          const next = await nextWork(work, "02");
          assert.equal(next.state, "blocked");
          assert.equal(next.ref, "02");
          assert.deepEqual(next.waitingOn, ["01"]);
        },
      ),
  },

  // Scenario: a dependency outside the scope is still checked when reporting blocked
  {
    name: "work/next: a dependency outside scope is still checked when reporting blocked (next 01, dep 00)",
    run: () =>
      withStream(
        [
          { number: "00", status: "in-progress" },
          { number: "01", status: "not-started", depends: ["00"] },
        ],
        async (work) => {
          const next = await nextWork(work, "01");
          assert.equal(next.state, "blocked");
          assert.equal(next.ref, "01");
          assert.ok(next.waitingOn.includes("00"));
        },
      ),
  },

  // Scenario: a range that contains only done work reports done
  {
    name: "work/next: a range with only done work reports done (next 00-01)",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "done", depends: ["00"] },
        ],
        async (work) => {
          const next = await nextWork(work, "00-01");
          assert.equal(next.state, "done");
        },
      ),
  },

  // Scenario: a range whose only in-scope item is blocked reports blocked
  {
    name: "work/next: a range whose only in-scope item is blocked reports blocked (next 01-01)",
    run: () =>
      withStream(
        [
          { number: "00", status: "in-progress" },
          { number: "01", status: "not-started", depends: ["00"] },
        ],
        async (work) => {
          const next = await nextWork(work, "01-01");
          assert.equal(next.state, "blocked");
          assert.equal(next.ref, "01");
        },
      ),
  },

  // --- Scenario Outline: a range scope limits which drivers are considered ---
  // Stream: milestones 00..04, where 00 done and 01..04 not-started with deps done.
  // Row: 02 -> ready 02
  {
    name: "work/next: range outline row [02] -> ready 02",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "not-started" },
          { number: "02", status: "not-started" },
          { number: "03", status: "not-started" },
          { number: "04", status: "not-started" },
        ],
        async (work) => {
          const next = await nextWork(work, "02");
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "02");
        },
      ),
  },

  // Row: 04 -> ready 04
  {
    name: "work/next: range outline row [04] -> ready 04",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "not-started" },
          { number: "02", status: "not-started" },
          { number: "03", status: "not-started" },
          { number: "04", status: "not-started" },
        ],
        async (work) => {
          const next = await nextWork(work, "04");
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "04");
        },
      ),
  },

  // Row: 01-03 -> ready 01
  {
    name: "work/next: range outline row [01-03] -> ready 01 (first in span)",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "not-started" },
          { number: "02", status: "not-started" },
          { number: "03", status: "not-started" },
          { number: "04", status: "not-started" },
        ],
        async (work) => {
          const next = await nextWork(work, "01-03");
          assert.equal(next.state, "ready");
          assert.equal(next.ref, "01");
        },
      ),
  },

  // Row: 00 -> done (the only in-scope driver is done)
  {
    name: "work/next: range outline row [00] -> done (only in-scope driver is done)",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "not-started" },
          { number: "02", status: "not-started" },
          { number: "03", status: "not-started" },
          { number: "04", status: "not-started" },
        ],
        async (work) => {
          const next = await nextWork(work, "00");
          assert.equal(next.state, "done");
        },
      ),
  },

  // Row: 00-00 -> done
  {
    name: "work/next: range outline row [00-00] -> done",
    run: () =>
      withStream(
        [
          { number: "00", status: "done" },
          { number: "01", status: "not-started" },
          { number: "02", status: "not-started" },
          { number: "03", status: "not-started" },
          { number: "04", status: "not-started" },
        ],
        async (work) => {
          const next = await nextWork(work, "00-00");
          assert.equal(next.state, "done");
        },
      ),
  },

  // ============================================================================
  // 248 — 00_a-named-standalone-story-is-offered.feature
  // ============================================================================
  {
    name: "248 task00 R1 E1 [outline] a scope naming a standalone story offers it, by number and by range (3 statuses)",
    run: async () => {
      for (const status of ["not-started", "in-progress", "in-review"]) {
        await withStream([{ number: "04", type: "story", slug: "alone", status }], async (work) => {
          for (const scope of ["04", "4", "03-05"]) {
            const next = await nextWork(work, scope);
            assert.deepEqual([next.state, next.ref, next.type, next.status], ["ready", "04", "story", status], `${status} by ${scope}`);
            assert.deepEqual(next.readySet.map((member) => member.ref), ["04"]);
          }
        });
      }
    },
  },
  {
    name: "248 task00 R1 E2, E3 · a done standalone story answers done, and one in review does too on a walk that ends at review",
    run: async () => {
      await withStream([{ number: "04", type: "story", status: "done" }], async (work) => assert.deepEqual(await nextWork(work, "04"), { state: "done" }));
      await withStream([{ number: "04", type: "story", status: "in-review" }], async (work) => assert.deepEqual(await nextWork(work, "04", { throughReview: true }), { state: "done" }));
    },
  },
  {
    name: "248 task00 R2 E4 · an unfinished dependency blocks a standalone story, and a finished one does not",
    run: async () => {
      for (const [status, state] of [["in-progress", "blocked"], ["done", "ready"]]) {
        await withStream([{ number: "03", status }, { number: "04", type: "story", status: "not-started", depends: ["03"] }], async (work) => {
          const next = await nextWork(work, "04");
          assert.equal(next.state, state);
          assert.equal(next.ref, "04");
          if (state === "blocked") assert.deepEqual(next.waitingOn, ["03"]);
        });
      }
    },
  },
  {
    name: "248 task00 R2 E5 [outline] a standalone story another node holds is passed over, and a stale holder's is reclaimable (3 rows)",
    run: () => withStream([{ number: "04", type: "story", status: "not-started" }], async (work) => {
      for (const entry of [{ state: "leased-live", holder: "node-b" }, { routed: "elsewhere" }]) {
        assert.deepEqual(await nextWork(work, "04", { candidacyView: new Map([["04", entry]]) }), { state: "done" }, "not offered, as any other passed-over item");
      }
      const stale = await nextWork(work, "04", { candidacyView: new Map([["04", { state: "leased-stale", holder: "node-b" }]]) });
      assert.deepEqual([stale.state, stale.ref, stale.reclaimable, stale.leasedBy], ["ready", "04", true, "node-b"]);
      await withStream([{ number: "03", type: "story", status: "not-started" }, { number: "04", type: "story", status: "not-started" }], async (two) => {
        for (const [entry, skipped] of [
          [{ state: "leased-live", holder: "node-b" }, { ref: "03", state: "leased-live", holderNode: "node-b" }],
          [{ routed: "elsewhere" }, { ref: "03", state: "routed-elsewhere" }],
        ]) {
          const next = await nextWork(two, "03-04", { candidacyView: new Map([["03", entry]]) });
          assert.equal(next.ref, "04");
          assert.deepEqual(next.skipped, [skipped], "named beside the item that is offered");
        }
      });
    }),
  },
  {
    name: "248 task00 R3 E6 [outline] no scope, another item's scope, a span and free text never offer a standalone story (4 rows)",
    run: () => withStream([{ number: "03", status: "in-progress", stories: [{ number: "01", status: "not-started" }] }, { number: "04", type: "story", status: "not-started" }], async (work) => {
      for (const scope of [undefined, "03", "03/01-02", "some-slug"]) {
        const next = await nextWork(work, scope);
        assert.deepEqual(next.readySet.map((member) => member.ref), ["03/01"], String(scope));
      }
    }),
  },
];
