import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripComments } from "../../support/source-slice.mjs";

const source = async file => stripComments(await readFile(new URL("../../../packages/" + file + ".mjs", import.meta.url), "utf8"));

export const archTests = [{
  name: "arch/236 FF-23604 · lesson consumers share the owning document and canonical reader",
  async run() {
    const index = await source("knowledge/src/memory/local-indexing");
    const checkIndex = text => assert.match(text, /await\s+readLessonSource\(item\)/u, "index must use the owning lesson source");
    checkIndex(index);
    assert.throws(() => checkIndex(index.replace("await readLessonSource(item)", 'readFile("RETROSPECTIVE.md")')), /owning lesson source/);
    const accounting = await source("work/src/memory-accounting");
    for (const reader of [index, accounting]) {
      assert.match(reader, /\blessonSections\(/u);
      assert.match(reader, /\breadLessonMeta\(/u);
      assert.match(reader, /\breadLessonSource\(item\)/u);
    }
    const validate = await source("work/src/commands/validate");
    assert.match(validate, /readLessonSource\(item,/u);
    assert.match(validate, /lessonMetaProblems\(/u);
    for (const lane of ["lesson-meta", "memory-effectiveness"]) {
      assert.match(await source("work/src/doctor/" + lane), /\blessonSource\(item\b/u);
    }
    assert.match(accounting, /return lessonSource\(/u);
    assert.match(accounting, /!includeDraft && !hasSpecReceipt\(/u);
  },
}];
