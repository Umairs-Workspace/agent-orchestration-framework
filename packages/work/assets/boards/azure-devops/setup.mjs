import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { AzureBoardError } from "./http.mjs";

// The Azure DevOps template's setup (219/ADR-006), called by `aof work board init`. Sign-in is the
// az CLI's own, so it checks that az is signed in and asks for the organization and project the
// template leaves as placeholders. The process template's work item types and states are an
// administrator's, so nothing is created on the board.
const PLACEHOLDERS = Object.freeze({ organization: "your-organization", project: "Your Project" });
const QUESTIONS = Object.freeze({ organization: "Azure DevOps organization", project: "Azure DevOps project" });

export function createAzureSetup(definition, { runAz = promisify(execFile) } = {}) {
  async function run({ io, values = {}, dryRun = false }) {
    const result = { signIn: "accepted", values: {}, adopted: [], created: [], described: [], missing: [], planned: [] };
    try {
      await runAz("az", ["account", "show", "--output", "json"], { timeout: 15_000, windowsHide: true });
    } catch {
      if (!dryRun) throw new AzureBoardError("Azure DevOps sign-in is unavailable. Run az login as the account executing AOF, then run this again.", { code: "azure-board-auth", status: 401 });
      result.signIn = "needed";
      result.planned.push("sign in with az login");
    }
    for (const [field, placeholder] of Object.entries(PLACEHOLDERS)) {
      const key = `board.${field}`;
      const current = definition.board[field];
      if (values[key] != null) {
        if (values[key] !== current) result.values[key] = values[key];
      } else if (!current || current === placeholder) {
        if (dryRun) result.planned.push(`ask for ${key}`);
        else result.values[key] = (await io.ask(QUESTIONS[field], { key })).trim();
      }
    }
    const project = result.values["board.project"];
    if (project && definition.board.area === `${PLACEHOLDERS.project}\\AOF`) result.values["board.area"] = `${project}\\AOF`;
    return result;
  }
  return { run };
}

export const setup = (input, context) => createAzureSetup(context.definition).run(input);
