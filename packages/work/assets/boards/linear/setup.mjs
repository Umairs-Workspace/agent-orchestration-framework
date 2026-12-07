import os from "node:os";
import { readFile } from "node:fs/promises";
import { LinearBoardError, REPO_GROUP, createLinearGraphql, credentialsPath, readCredentials, writeCredentials } from "./graphql.mjs";

// The Linear template's setup (219/ADR-006), called by `aof work board init`. It signs this node in
// as the OAuth app, chooses the team, and prepares what the definition names: the workflow states,
// the project statuses and the type label group, for issues and for projects. What exists is kept;
// an empty description is filled from setup.json, and text someone wrote is never replaced. The
// creates run under the app's own token: Linear refuses the admin scope to a client-credentials app
// ("Invalid scope: admin", measured on VoiceVox 2026-12-05), so each change Linear refuses is listed
// for an administrator and the rest still go through. A secret is asked for without echo and
// written only once Linear has accepted it.
//
// A product spans repos (219/ADR-008): setup names the repo after the project folder unless
// board.repo says otherwise, creates the workspace "Repo" label group with the repo's label, and
// creates the initiative board.initiative names, each adopted when it exists.
const ATTEMPTS = 3;
const SETUP = JSON.parse(await readFile(new URL("./setup.json", import.meta.url), "utf8"));
const governed = ["not-started", "in-progress", "blocked", "in-review", "done"];
const prototype = ["active", "paused", "done", "abandoned"];

const DOCUMENTS = Object.freeze({
  viewer: "query AofSetupViewer { viewer { id } }",
  teams: "query AofSetupTeams { organization { urlKey } teams { nodes { id key name } } }",
  // Three small reads, not one: Linear refuses a query nesting the team's lists under `teams`
  // with descriptions as "Query too complex" (measured on VoiceVox, 2026-12-05).
  team: "query AofSetupTeam($id: String!) { team(id: $id) { id key states(first: 100) { nodes { id name type description } } labels(first: 250) { nodes { id name isGroup description parent { id name } } } } }",
  projectStatuses: "query AofSetupProjectStatuses { projectStatuses(first: 100) { nodes { id name type description position } } }",
  projectLabels: "query AofSetupProjectLabels { projectLabels(first: 250) { nodes { id name isGroup description parent { id name } } } }",
  stateCreate: "mutation AofSetupStateCreate($input: WorkflowStateCreateInput!) { workflowStateCreate(input: $input) { success workflowState { id } } }",
  stateUpdate: "mutation AofSetupStateUpdate($id: String!, $input: WorkflowStateUpdateInput!) { workflowStateUpdate(id: $id, input: $input) { success } }",
  statusCreate: "mutation AofSetupStatusCreate($input: ProjectStatusCreateInput!) { projectStatusCreate(input: $input) { success status { id } } }",
  statusUpdate: "mutation AofSetupStatusUpdate($id: String!, $input: ProjectStatusUpdateInput!) { projectStatusUpdate(id: $id, input: $input) { success } }",
  issueLabelCreate: "mutation AofSetupIssueLabelCreate($input: IssueLabelCreateInput!) { issueLabelCreate(input: $input) { success issueLabel { id } } }",
  issueLabelUpdate: "mutation AofSetupIssueLabelUpdate($id: String!, $input: IssueLabelUpdateInput!) { issueLabelUpdate(id: $id, input: $input) { success } }",
  projectLabelCreate: "mutation AofSetupProjectLabelCreate($input: ProjectLabelCreateInput!) { projectLabelCreate(input: $input) { success projectLabel { id } } }",
  projectLabelUpdate: "mutation AofSetupProjectLabelUpdate($id: String!, $input: ProjectLabelUpdateInput!) { projectLabelUpdate(id: $id, input: $input) { success } }",
  initiatives: "query AofSetupInitiatives($name: String!) { initiatives(filter: { name: { eq: $name } }) { nodes { id name description } } }",
  initiativeCreate: "mutation AofSetupInitiativeCreate($input: InitiativeCreateInput!) { initiativeCreate(input: $input) { success initiative { id } } }",
  initiativeUpdate: "mutation AofSetupInitiativeUpdate($id: String!, $input: InitiativeUpdateInput!) { initiativeUpdate(id: $id, input: $input) { success } }",
  // The items this workspace already links, read by ID whatever their labels (219 F-06).
  linkedIssues: "query AofSetupLinkedIssues($filter: IssueFilter) { issues(filter: $filter, first: 50, includeArchived: true) { nodes { id title labels(first: 50) { nodes { id name parent { name } } } } } }",
  linkedProjects: "query AofSetupLinkedProjects($filter: ProjectFilter) { projects(filter: $filter, first: 50, includeArchived: true) { nodes { id name labels(first: 50) { nodes { id name parent { name } } } initiatives(first: 50) { nodes { id name } } } } }",
  // Add one label and keep every other: a teammate's label is never replaced.
  issueAddLabel: "mutation AofSetupIssueAddLabel($id: String!, $labelId: String!) { issueAddLabel(id: $id, labelId: $labelId) { success } }",
  projectAddLabel: "mutation AofSetupProjectAddLabel($id: String!, $labelId: String!) { projectAddLabel(id: $id, labelId: $labelId) { success } }",
  initiativeToProject: "mutation AofSetupInitiativeToProject($input: InitiativeToProjectCreateInput!) { initiativeToProjectCreate(input: $input) { success } }",
});

const SIGN_IN = [
  "Sign this node in as the Linear OAuth app:",
  "  Linear → Settings → API → OAuth applications → your app, with Client credentials switched on.",
  "  Copy its client ID and client secret. The secret is not shown as you type.",
].join("\n");

const unique = values => [...new Set(values.filter(value => value != null))];
const authFault = error => /^linear-board-auth-/u.test(String(error?.code ?? ""));
// A change Linear refuses on its own terms (permission, or a label name already taken anywhere in
// the team or workspace, whatever its group or case) is listed with Linear's reason; a transport or
// sign-in fault is raised.
const refusedChange = error => error?.code === "linear-board-graphql" || (error?.code === "linear-board-http" && error.status === 400);
const reasonOf = error => String(error?.message ?? "").replace(/^Linear (?:refused the request|answered HTTP 400): /u, "").replace(/\.+$/u, "");

export function createLinearSetup(definition, transport = {}) {
  const { board, mappings } = definition;
  const platform = transport.platform ?? process.platform;
  const file = credentialsPath(transport.home ?? os.homedir());
  const connect = credentials => createLinearGraphql({ ...transport, credentials });
  const statusPart = (type, status, kind) => {
    const value = mappings.states[type]?.[status];
    if (value == null) return null;
    const [issue, project = issue] = value.split(" / ");
    return kind === "issue" ? issue : project;
  };

  async function accepted(credentials) {
    const graphql = connect(credentials);
    await graphql.send(DOCUMENTS.viewer);
    return graphql;
  }

  // The file's credentials when Linear accepts them; otherwise typed ones, written once accepted.
  async function signIn(io, dryRun) {
    let fault;
    try {
      const credentials = await readCredentials(file, platform);
      return { state: "accepted", credentials, graphql: await accepted(credentials) };
    } catch (error) {
      if (!authFault(error)) throw error;
      fault = error;
    }
    if (dryRun) return { state: "needed", reason: fault.message };
    if (!io.interactive) {
      const error = new LinearBoardError(fault.message, { code: fault.code, status: fault.status });
      error.needsTerminal = true;
      throw error;
    }
    io.say(SIGN_IN);
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      const clientId = (await io.ask("Linear client ID")).trim();
      const clientSecret = (await io.askSecret("Linear client secret")).trim();
      try {
        const credentials = { clientId, clientSecret };
        const graphql = await accepted(credentials);
        await writeCredentials(file, credentials, platform);
        io.say(`Signed in. Credentials saved to ${file}, readable only by you.`);
        return { state: "signed-in", credentials, graphql };
      } catch (error) {
        if (error?.code !== "linear-board-auth-refused") throw error;
        io.say(attempt < ATTEMPTS ? "Linear refused those credentials. Check the client ID and secret, and try again." : "Linear refused those credentials.");
      }
    }
    throw new LinearBoardError(`Linear refused the credentials ${ATTEMPTS} times. Nothing was saved.`, { code: "linear-board-auth-refused", status: 401 });
  }

  async function chooseTeam(graphql, io, values, dryRun) {
    const { organization, teams } = await graphql.send(DOCUMENTS.teams);
    const reachable = teams.nodes;
    const keys = reachable.map(team => team.key);
    const wanted = values["board.team"];
    if (wanted != null) {
      if (!keys.includes(wanted)) throw new LinearBoardError(`The Linear app cannot reach team ${wanted}. It reaches ${keys.join(", ") || "no team"}.`, { code: "linear-board-access" });
      return { team: wanted, organization, reachable };
    }
    if (keys.includes(board.team)) return { team: board.team, organization, reachable };
    if (keys.length === 1) return { team: keys[0], organization, reachable };
    if (keys.length === 0) throw new LinearBoardError("The Linear app reaches no team. Add it to a team in Linear, then run this again.", { code: "linear-board-access" });
    if (dryRun) return { team: null, choices: keys, organization, reachable };
    const team = await io.choose("Which Linear team keeps this project's work?",
      reachable.map(entry => ({ value: entry.key, label: `${entry.key} · ${entry.name}` })), { key: "board.team" });
    return { team, organization, reachable };
  }

  // Every name the definition needs, against what the team has, as the steps that would close it.
  function plan(team, data, { repo, initiative }) {
    const where = {
      state: `Linear → Settings → Teams → ${team} → Issue statuses`,
      status: "Linear → Settings → Projects → Statuses",
      issueLabel: "Linear → Settings → Issue labels",
      projectLabel: "Linear → Settings → Projects → Labels",
      initiative: "Linear → Initiatives",
    };
    const steps = [];
    const adopted = [];
    const consider = (kind, name, found, spec, extra = {}) => {
      const description = spec?.description ?? "";
      if (!found) steps.push({ kind, action: "create", name, spec: spec ?? {}, where: where[kind], ...extra });
      else if (!found.description && description) steps.push({ kind, action: "describe", name, id: found.id, description, where: where[kind] });
      else adopted.push(`${kind} ${name}`);
    };
    const types = Object.keys(mappings.types);
    const issueStates = unique([board.backlog, ...types.filter(type => type !== "prototype").flatMap(type => governed.map(status => statusPart(type, status, "issue")))]);
    const statuses = unique([board.backlog, ...types.flatMap(type => (type === "prototype" ? prototype : governed).map(status => statusPart(type, status, "project")))]);
    for (const name of issueStates) consider("state", name, data.states.find(state => state.name === name), SETUP.states[name]);
    for (const name of statuses) consider("status", name, data.statuses.find(status => status.name === name), SETUP.projectStatuses[name]);
    const groupsOf = [[board.labelGroup, SETUP.labelGroup, unique(Object.values(mappings.types)).map(name => [name, SETUP.labels[name]])]];
    if (repo) groupsOf.push([REPO_GROUP, SETUP.repoGroup, [[repo, { ...SETUP.repoLabel, description: SETUP.repoLabel.description.replace("{repo}", repo) }]]]);
    for (const [kind, labels] of [["issueLabel", data.issueLabels], ["projectLabel", data.projectLabels]]) {
      for (const [groupName, groupSpec, members] of groupsOf) {
        const group = labels.find(label => label.isGroup && label.name === groupName);
        consider(kind, groupName, group, { ...groupSpec, isGroup: true }, { group: true, groupName });
        for (const [name, spec] of members) {
          const found = labels.find(label => !label.isGroup && label.name === name && label.parent?.name === groupName);
          consider(kind, `${groupName}/${name}`, found, spec, { label: name, groupName, parentId: group?.id ?? null });
        }
      }
    }
    if (initiative) consider("initiative", initiative, data.initiatives.find(entry => entry.name === initiative), SETUP.initiative);
    return { steps, adopted };
  }

  async function apply(graphql, teamId, step, groups) {
    const create = async (document, field, input) => {
      const data = await graphql.send(document, { input });
      return Object.values(data[field]).find(value => value && typeof value === "object")?.id ?? null;
    };
    const { spec } = step;
    if (step.action === "describe") {
      const document = { state: DOCUMENTS.stateUpdate, status: DOCUMENTS.statusUpdate, issueLabel: DOCUMENTS.issueLabelUpdate, projectLabel: DOCUMENTS.projectLabelUpdate, initiative: DOCUMENTS.initiativeUpdate }[step.kind];
      await graphql.send(document, { id: step.id, input: { description: step.description } });
      return;
    }
    if (step.kind === "state") {
      await create(DOCUMENTS.stateCreate, "workflowStateCreate", { teamId, name: step.name, type: spec.type ?? "started", color: spec.color ?? "#95a2b3", ...(spec.description && { description: spec.description }) });
    } else if (step.kind === "status") {
      await create(DOCUMENTS.statusCreate, "projectStatusCreate", { name: step.name, type: spec.type ?? "started", color: spec.color ?? "#95a2b3", position: groups.position++, ...(spec.description && { description: spec.description }) });
    } else if (step.kind === "initiative") {
      await create(DOCUMENTS.initiativeCreate, "initiativeCreate", { name: step.name, ...(spec.description && { description: spec.description }) });
    } else {
      // Workspace labels, which every team sees: Linear refuses the app a team-owned label ("not
      // allowed to take action", measured on VoiceVox 2026-12-05) and accepts a workspace one.
      const issue = step.kind === "issueLabel";
      const parentId = step.group ? null : step.parentId ?? groups[`${step.kind}:${step.groupName}`];
      const input = { name: step.group ? step.name : step.label, color: spec.color ?? "#95a2b3", ...(spec.description && { description: spec.description }),
        ...(step.group && { isGroup: true }), ...(parentId && { parentId }) };
      const id = await create(issue ? DOCUMENTS.issueLabelCreate : DOCUMENTS.projectLabelCreate, issue ? "issueLabelCreate" : "projectLabelCreate", input);
      if (step.group) groups[`${step.kind}:${step.groupName}`] = id;
    }
  }

  // Items published before the repo was named carry no Repo label, and every read asks for it, so
  // init labels each item this workspace already links, and files each linked project under the
  // initiative: the one adoption path (219 F-06). A later removal still reads as missing (07 E9).
  async function adoptLinked(send, { team, repo, initiative, linked, dryRun }, result) {
    if (!linked.length || (!repo && !initiative)) return;
    const chunks = [];
    for (let at = 0; at < linked.length; at += 50) chunks.push(linked.slice(at, at + 50));
    const issues = [];
    const projects = [];
    for (const ids of chunks) {
      issues.push(...(await send(DOCUMENTS.linkedIssues, { filter: { id: { in: ids } } })).issues.nodes);
      projects.push(...(await send(DOCUMENTS.linkedProjects, { filter: { id: { in: ids } } })).projects.nodes);
    }
    const labelIdOf = async kind => {
      if (!repo) return null;
      const labels = kind === "issue" ? (await send(DOCUMENTS.team, { id: team })).team.labels.nodes : (await send(DOCUMENTS.projectLabels)).projectLabels.nodes;
      return labels.find(label => !label.isGroup && label.name === repo && label.parent?.name === REPO_GROUP)?.id ?? null;
    };
    const [issueLabel, projectLabel] = dryRun ? [null, null] : [await labelIdOf("issue"), await labelIdOf("project")];
    const initiativeId = dryRun || !initiative ? null : (await send(DOCUMENTS.initiatives, { name: initiative })).initiatives.nodes[0]?.id ?? null;
    const refOf = raw => /^(\S+) · /u.exec(raw.title ?? raw.name ?? "")?.[1] ?? raw.id;
    const hasRepo = raw => (raw.labels?.nodes ?? []).some(label => label.name === repo && label.parent?.name === REPO_GROUP);
    const labelled = [];
    const filed = [];
    for (const [kind, rows, labelId] of [["issue", issues, issueLabel], ["project", projects, projectLabel]]) {
      for (const raw of rows) {
        if (repo && !hasRepo(raw)) labelled.push({ kind, raw, labelId });
        // By name, so a dry run, which looks no initiative up, sees a project already filed.
        if (kind === "project" && initiative && !(raw.initiatives?.nodes ?? []).some(entry => entry.id === initiativeId || entry.name === initiative)) filed.push(raw);
      }
    }
    const label = `${REPO_GROUP}/${repo}`;
    if (dryRun) {
      if (labelled.length) result.planned.push(`label ${labelled.length} linked item(s) ${label}: ${labelled.map(({ raw }) => refOf(raw)).join(", ")}`);
      if (filed.length) result.planned.push(`file ${filed.length} linked project(s) under initiative "${initiative}": ${filed.map(refOf).join(", ")}`);
      return;
    }
    const done = { labelled: [], filed: [] };
    for (const { kind, raw, labelId } of labelled) {
      if (labelId == null) { result.missing.push(`label ${refOf(raw)} ${label} (the label does not exist)`); continue; }
      try {
        await send(kind === "issue" ? DOCUMENTS.issueAddLabel : DOCUMENTS.projectAddLabel, { id: raw.id, labelId });
        done.labelled.push(refOf(raw));
      } catch (error) {
        if (!refusedChange(error)) throw error;
        result.missing.push(`label ${refOf(raw)} ${label} (Linear: ${reasonOf(error)})`);
      }
    }
    for (const raw of filed) {
      if (initiativeId == null) { result.missing.push(`file ${refOf(raw)} under initiative "${initiative}" (the initiative does not exist)`); continue; }
      try {
        await send(DOCUMENTS.initiativeToProject, { input: { initiativeId, projectId: raw.id } });
        done.filed.push(refOf(raw));
      } catch (error) {
        if (!refusedChange(error)) throw error;
        result.missing.push(`file ${refOf(raw)} under initiative "${initiative}" (Linear: ${reasonOf(error)})`);
      }
    }
    if (done.labelled.length) result.created.push(`${label} on ${done.labelled.length} linked item(s): ${done.labelled.join(", ")}`);
    if (done.filed.length) result.created.push(`initiative "${initiative}" on ${done.filed.length} linked project(s): ${done.filed.join(", ")}`);
  }

  async function run({ io, values = {}, dryRun = false, project = {}, linked = [] }) {
    const signedIn = await signIn(io, dryRun);
    const result = { signIn: signedIn.state, values: {}, adopted: [], created: [], described: [], missing: [], skipped: [], planned: [] };
    if (signedIn.state === "needed") {
      result.planned.push(`sign in as the Linear OAuth app (${signedIn.reason})`);
      return result;
    }
    const { team, choices, organization, reachable } = await chooseTeam(signedIn.graphql, io, values, dryRun);
    if (organization?.urlKey && organization.urlKey !== board.workspace) result.values["board.workspace"] = organization.urlKey;
    if (team == null) {
      result.planned.push(`choose the team among ${choices.join(", ")}, or pass --set board.team=<key>`);
      return result;
    }
    if (team !== board.team) result.values["board.team"] = team;
    const repo = values["board.repo"] ?? board.repo ?? project.name ?? null;
    if (repo && repo !== board.repo) result.values["board.repo"] = repo;
    const initiative = values["board.initiative"] ?? board.initiative ?? null;
    if (initiative && initiative !== board.initiative) result.values["board.initiative"] = initiative;
    const send = signedIn.graphql.send;
    const found = (await send(DOCUMENTS.team, { id: reachable.find(entry => entry.key === team).id })).team;
    const statuses = (await send(DOCUMENTS.projectStatuses)).projectStatuses.nodes;
    const projectLabels = (await send(DOCUMENTS.projectLabels)).projectLabels.nodes;
    const initiatives = initiative ? (await send(DOCUMENTS.initiatives, { name: initiative })).initiatives.nodes : [];
    const { steps, adopted } = plan(team, { states: found.states.nodes, statuses, issueLabels: found.labels.nodes, projectLabels, initiatives }, { repo, initiative });
    result.adopted = adopted;
    const noun = { state: "issue status", status: "project status", issueLabel: "issue label", projectLabel: "project label", initiative: "initiative" };
    const describe = step => `${step.action === "create" ? "create" : "describe"} ${noun[step.kind]} "${step.name}"`;
    // A label name Linear already holds, whatever its group or case, is named before anything is sent.
    const taken = (kind, name, groupName) => (kind === "issueLabel" ? found.labels.nodes : projectLabels)
      .find(label => label.name.toLowerCase() === name.toLowerCase() && label.parent?.name !== groupName && !(label.isGroup && name === groupName));
    const clashOf = step => step.action === "create" && (step.kind === "issueLabel" || step.kind === "projectLabel") && taken(step.kind, step.group ? step.name : step.label, step.groupName);
    const named = label => `${label.parent ? `${label.parent.name}/` : ""}${label.name}`;
    if (dryRun) {
      result.planned.push(...steps.map(step => {
        const clash = clashOf(step);
        return clash ? `${describe(step)}, but Linear already has a label "${named(clash)}" (names are unique whatever their group or case)` : describe(step);
      }));
      await adoptLinked(send, { team: found.id, repo, initiative, linked, dryRun }, result);
      return result;
    }
    const groups = { position: Math.max(0, ...statuses.map(status => Number(status.position) || 0)) + 1 };
    for (const step of steps) {
      // A label whose group could not be created cannot be created either.
      const orphan = !step.group && step.label && step.parentId == null && groups[`${step.kind}:${step.groupName}`] === undefined;
      if (orphan && groups[`${step.kind}:${step.groupName}Refused`]) {
        result.missing.push(`${describe(step)} in ${step.where} (its group could not be created)`);
        continue;
      }
      const clash = clashOf(step);
      if (clash) {
        if (step.group) groups[`${step.kind}:${step.groupName}Refused`] = true;
        result.missing.push(`${describe(step)} in ${step.where} (Linear already has a label "${named(clash)}"; label names are unique whatever their group or case, so rename or remove it)`);
        continue;
      }
      try {
        await apply(signedIn.graphql, found.id, step, groups);
      } catch (error) {
        if (!refusedChange(error)) throw error;
        // A description is a nicety: Linear lets only an admin edit a status, so one it refuses is
        // noted and init still succeeds. A refused create is work the board needs.
        if (step.action === "describe") {
          result.skipped.push(step.name);
          continue;
        }
        if (step.group) groups[`${step.kind}:${step.groupName}Refused`] = true;
        result.missing.push(`${describe(step)} in ${step.where} (Linear: ${reasonOf(error)})`);
        continue;
      }
      (step.action === "create" ? result.created : result.described).push(describe(step).replace(/^(create|describe) /u, ""));
    }
    await adoptLinked(send, { team: found.id, repo, initiative, linked, dryRun }, result);
    if (result.missing.length) {
      result.permission = "Linear did not take these from the app. Each line says why and where to do it in Linear. Everything else is done.";
    }
    if (result.skipped.length) {
      result.note = `Descriptions not added to ${result.skipped.join(", ")}: Linear lets only an admin edit statuses. Optional; add them in Linear if you want them.`;
    }
    return result;
  }

  return { run };
}

export const setup = (input, context) => createLinearSetup(context.definition).run(input);
