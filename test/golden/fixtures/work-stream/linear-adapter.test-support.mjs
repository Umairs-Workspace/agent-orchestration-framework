import { createHash } from "node:crypto";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import yaml from "js-yaml";

// 219/01 — a recorded Linear workspace for the example adapter: the OAuth token endpoint and the
// GraphQL operations the adapter names, over in-memory issues, projects, relations and history.
// Requests are logged by operation and by the INDEX of the token they carried, never by its value,
// and the token endpoint is logged without its secret: nothing here can leak into a recording.
const recordings = JSON.parse(await readFile(new URL("./linear-recordings.json", import.meta.url), "utf8"));
export const FIXTURE_SECRET = "fixture-linear-client-secret-0f3c";
export const FIXTURE_CLIENT = "fixture-linear-client-id";
export const linearRecordings = recordings;

let definition;
export async function linearDefinition() {
  // The shipped template, with the recorded workspace's team and repo filled in as `aof work board
  // init` would (219/07: every Linear lane runs with its reads filtered to the repo).
  definition ??= yaml.load(await readFile(new URL("../../../../packages/work/assets/boards/linear/board.yaml", import.meta.url), "utf8"), { schema: yaml.JSON_SCHEMA });
  definition.board.team = recordings.team.key;
  definition.board.repo = recordings.repo;
  return structuredClone(definition);
}

export async function writeLinearCredentials(home, { mode = 0o600, body } = {}) {
  const dir = path.join(home, ".aof", "credentials");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, "linear.json");
  await writeFile(file, body ?? JSON.stringify({ clientId: FIXTURE_CLIENT, clientSecret: FIXTURE_SECRET }));
  await chmod(file, mode);
  return file;
}

const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const iso = value => value == null ? null : new Date(value).toISOString();

// `stateFile` persists the workspace between processes (219/03): every request loads it, and every
// request that changes it saves it, so each CLI process in a replay sees the board the last one left.
export async function linearRecording({
  home, platform = "darwin", missing = [], hideTeam = false, start = "2026-12-04T09:00:00Z", credentials = true, expiresIn, stateFile,
  // 219/05 — board init: the teams the app reaches, whether the admin scope is granted, and the
  // descriptions an existing state, status or label already carries ("status:In Review": "…").
  // `forbid` names setup operations Linear refuses to the app for want of permission.
  teams = null, refuseAdmin = false, descriptions = {}, forbid = [],
  // 219/06 — `logBodies` keeps each request's variables in the persisted log, so a case can show
  // what a CLI process sent (no credential travels in a GraphQL variable).
  logBodies = false,
  // 219/07 — values over the shared definition's `board:` (board.initiative, another board.repo),
  // and the initiatives the workspace already holds ({ id, name, description }).
  board = {}, initiatives: initialInitiatives = [],
  // 219 F-08 — store text as Linear does: `*` bullets, `[X]` ticks, a bare URL as `[url](<url>)`, and
  // no leading blank line, with fenced blocks kept as sent (measured on VoiceVox, 2026-12-06).
  restyle = false,
} = {}) {
  const { createLinearAdapter } = await import("../../../../packages/work/assets/boards/linear/adapter.mjs");
  const { createLinearSetup } = await import("../../../../packages/work/assets/boards/linear/setup.mjs");
  if (credentials) await writeLinearCredentials(home);
  const without = (rows, kind) => rows.filter(row => !missing.includes(`${kind}:${row.name}`));
  const described = (rows, kind) => rows.map(row => ({ ...row, description: descriptions[`${kind}:${row.parent ? `${row.parent.name}/` : ""}${row.name}`] ?? "" }));
  const team = {
    ...recordings.team,
    states: described(without(recordings.states, "state"), "state"),
    statuses: described(without(recordings.projectStatuses, "status"), "status"),
    issueLabels: described(recordings.issueLabels.filter(label => !missing.includes(`label:${label.parent ? `${label.parent.name}/` : ""}${label.name}`)), "label"),
    projectLabels: described(recordings.projectLabels.filter(label => !missing.includes(`label:${label.parent ? `${label.parent.name}/` : ""}${label.name}`)), "label"),
  };
  const reachable = teams ?? [{ id: team.id, key: team.key, name: "Engineering" }];
  const issues = new Map();
  const projects = new Map();
  const initiatives = structuredClone(initialInitiatives);
  const issueRelations = [];
  const projectRelations = [];
  // 219/06 — Linear documents on a project or issue, and the files uploaded for diagrams.
  const documents = [];
  const uploads = [];
  const requests = [];
  let clock = Date.parse(start);
  let secret = FIXTURE_SECRET;
  let grants = true;
  // Only a digest of each minted token is kept, and persisted; the values stay in this process.
  let tokens = [];
  const minted = [];
  const digest = value => createHash("sha256").update(value).digest("hex");
  let forced401 = 0;
  let loseNext = null;
  let failNext = null;
  let sequence = 0;
  // Linear ignores a create's sortOrder and puts the new issue at the top (measured 2026-12-05).
  let top = 0;
  // Scripted for the persisted workspace: teammate edits, and an outage after the Nth create.
  let edits = [];
  let failAfterCreates = null;
  let creates = 0;
  let down = false;
  const state = id => team.states.find(row => row.id === id) ?? recordings.states.find(row => row.id === id);
  const status = id => team.statuses.find(row => row.id === id) ?? recordings.projectStatuses.find(row => row.id === id);
  // A label setup or a case created is the team's; the recorded ones render even when a case hid them.
  const issueLabel = id => team.issueLabels.find(label => label.id === id) ?? recordings.issueLabels.find(label => label.id === id);
  const projectLabel = id => team.projectLabels.find(label => label.id === id) ?? recordings.projectLabels.find(label => label.id === id);
  // A label a case put on an item by ID alone (a teammate's own, another repo's) still renders.
  const unlisted = id => ({ id, name: id, parent: null });
  const labelId = (kind, type) => `${kind}-${type}`;
  const repoLabelId = (kind, repo = recordings.repo) => `${kind}-repo-${repo}`;
  const stateId = name => recordings.states.find(row => row.name === name)?.id;
  const statusId = name => recordings.projectStatuses.find(row => row.name === name)?.id;

  const renderDocument = document => ({ id: document.id, title: document.title, content: document.content });
  function stored(text) {
    if (!restyle || typeof text !== "string") return text;
    let fenced = false;
    return text.replace(/^\n+/u, "").split("\n").map(line => {
      if (/^```/u.test(line)) { fenced = !fenced; return line; }
      if (fenced) return line;
      return line.replace(/^(\s*)- /u, "$1* ").replace(/^(\s*\* )\[x\] /u, "$1[X] ").replace(/(^|\s)(https?:\/\/[^\s)>\]]+)/gu, "$1[$2](<$2>)");
    }).join("\n");
  }
  function addLabel(raw, labelId, field) {
    if (!raw) throw Object.assign(new Error("Entity not found"), { graphql: true });
    if (!raw.labelIds.includes(labelId)) raw.labelIds.push(labelId);
    return { [field]: { success: true } };
  }
  function renderIssue(raw) {
    return {
      id: raw.id, title: raw.title, description: raw.description ?? null, updatedAt: iso(raw.updatedAt), archivedAt: iso(raw.archivedAt), trashed: raw.trashed === true,
      sortOrder: raw.sortOrder ?? null, team: { id: raw.teamId }, state: state(raw.stateId),
      documents: { nodes: documents.filter(document => document.issueId === raw.id).map(renderDocument) },
      labels: { nodes: raw.labelIds.map(id => issueLabel(id) ?? unlisted(id)) },
      project: raw.projectId ? { id: raw.projectId } : null, parent: raw.parentId ? { id: raw.parentId } : null,
      inverseRelations: { nodes: issueRelations.filter(relation => relation.relatedIssueId === raw.id)
        .map(relation => ({ id: relation.id, type: relation.type, createdAt: iso(relation.createdAt), archivedAt: iso(relation.archivedAt), issue: { id: relation.issueId } })) },
      history: { nodes: raw.history.map(entry => ({ createdAt: iso(entry.at), actorId: entry.actor, botActor: null })) },
    };
  }
  function renderProject(raw) {
    return {
      id: raw.id, name: raw.name, content: raw.content ?? null, updatedAt: iso(raw.updatedAt), archivedAt: iso(raw.archivedAt), trashed: raw.trashed === true,
      sortOrder: raw.sortOrder ?? null, status: status(raw.statusId),
      documents: { nodes: documents.filter(document => document.projectId === raw.id).map(renderDocument) },
      labels: { nodes: raw.labelIds.map(id => projectLabel(id) ?? unlisted(id)) },
      relations: { nodes: projectRelations.filter(relation => relation.projectId === raw.id)
        .map(relation => ({ id: relation.id, type: relation.type, createdAt: iso(relation.createdAt), archivedAt: iso(relation.archivedAt), relatedProject: { id: relation.relatedProjectId } })) },
    };
  }

  // The filter shapes the adapter sends, interpreted: team, id, updatedAt, and the sibling query.
  function matches(raw, filter, kind) {
    if (!filter) return true;
    if (filter.or) return filter.or.some(branch => matches(raw, branch, kind)) && matches(raw, { ...filter, or: undefined }, kind);
    if (filter.team?.id?.eq && raw.teamId !== filter.team.id.eq) return false;
    if (filter.accessibleTeams?.id?.eq && !raw.teamIds.includes(filter.accessibleTeams.id.eq)) return false;
    if (filter.id?.in && !filter.id.in.includes(raw.id)) return false;
    if (filter.updatedAt?.gt && !(raw.updatedAt > Date.parse(filter.updatedAt.gt))) return false;
    if (filter.parent?.id?.eq && raw.parentId !== filter.parent.id.eq) return false;
    if (filter.parent?.null === true && raw.parentId != null) return false;
    if (filter.project?.id?.eq && raw.projectId !== filter.project.id.eq) return false;
    if (filter.labels?.some?.id?.eq && !raw.labelIds.includes(filter.labels.some.id.eq)) return false;
    return true;
  }
  function paged(rows, after) {
    const startAt = after == null ? 0 : Number(after);
    const slice = rows.slice(startAt, startAt + 50);
    return { nodes: slice, pageInfo: { hasNextPage: startAt + 50 < rows.length, endCursor: String(startAt + 50) } };
  }
  const visible = (raw, archived) => archived || (!raw.trashed && raw.archivedAt == null);
  const tick = () => { clock += 1000; return clock; };
  const record = (issueId, actor = recordings.appActor) => issues.get(issueId)?.history.push({ at: clock, actor });

  const created = (rows, input, extra = {}) => {
    const id = `created-${++sequence}`;
    rows.push({ id, name: input.name, type: input.type, description: input.description ?? "", ...extra });
    return id;
  };
  const describeRow = (rows, id, input) => {
    const row = rows.find(entry => entry.id === id);
    if (!row) throw Object.assign(new Error("Entity not found"), { graphql: true });
    row.description = input.description;
    return { success: true };
  };
  const operations = {
    AofViewer: () => ({ viewer: { id: recordings.appActor } }),
    AofSetupViewer: () => ({ viewer: { id: recordings.appActor } }),
    AofSetupTeams: () => ({ organization: { urlKey: "fixture" }, teams: { nodes: reachable } }),
    AofSetupTeam: ({ id }) => ({ team: hideTeam || id !== team.id ? null : { id: team.id, key: team.key, states: { nodes: team.states }, labels: { nodes: team.issueLabels } } }),
    AofSetupProjectStatuses: () => ({ projectStatuses: { nodes: team.statuses } }),
    AofSetupProjectLabels: () => ({ projectLabels: { nodes: team.projectLabels } }),
    AofSetupStateCreate: ({ input }) => ({ workflowStateCreate: { success: true, workflowState: { id: created(team.states, input) } } }),
    AofSetupStatusCreate: ({ input }) => ({ projectStatusCreate: { success: true, status: { id: created(team.statuses, input, { position: input.position }) } } }),
    AofSetupIssueLabelCreate: ({ input }) => {
      const parent = team.issueLabels.find(label => label.id === input.parentId);
      return { issueLabelCreate: { success: true, issueLabel: { id: created(team.issueLabels, input, { isGroup: input.isGroup === true, parent: parent ? { id: parent.id, name: parent.name } : null }) } } };
    },
    AofSetupProjectLabelCreate: ({ input }) => {
      const parent = team.projectLabels.find(label => label.id === input.parentId);
      return { projectLabelCreate: { success: true, projectLabel: { id: created(team.projectLabels, input, { isGroup: input.isGroup === true, parent: parent ? { id: parent.id, name: parent.name } : null }) } } };
    },
    AofSetupStateUpdate: ({ id, input }) => ({ workflowStateUpdate: describeRow(team.states, id, input) }),
    AofSetupStatusUpdate: ({ id, input }) => ({ projectStatusUpdate: describeRow(team.statuses, id, input) }),
    AofSetupIssueLabelUpdate: ({ id, input }) => ({ issueLabelUpdate: describeRow(team.issueLabels, id, input) }),
    AofSetupProjectLabelUpdate: ({ id, input }) => ({ projectLabelUpdate: describeRow(team.projectLabels, id, input) }),
    // 219/07 — initiatives: a product's projects from every repo.
    AofSetupInitiatives: ({ name }) => ({ initiatives: { nodes: initiatives.filter(entry => entry.name === name).map(({ id, name, description }) => ({ id, name, description: description ?? "" })) } }),
    AofSetupInitiativeCreate: ({ input }) => ({ initiativeCreate: { success: true, initiative: { id: created(initiatives, input) } } }),
    AofSetupInitiativeUpdate: ({ id, input }) => ({ initiativeUpdate: describeRow(initiatives, id, input) }),
    // 219 F-06: init adopts the items a workspace already links.
    AofSetupLinkedIssues: ({ filter }) => ({ issues: { nodes: [...issues.values()].filter(raw => matches(raw, filter, "issue")).map(raw => ({ id: raw.id, title: raw.title, labels: renderIssue(raw).labels })) } }),
    AofSetupLinkedProjects: ({ filter }) => ({ projects: { nodes: [...projects.values()].filter(raw => matches(raw, filter, "project")).map(raw => ({ id: raw.id, name: raw.name, labels: renderProject(raw).labels, initiatives: { nodes: (raw.initiativeIds ?? []).map(id => ({ id, name: initiatives.find(entry => entry.id === id)?.name ?? null })) } })) } }),
    AofSetupIssueAddLabel: ({ id, labelId }) => addLabel(issues.get(id), labelId, "issueAddLabel"),
    AofSetupProjectAddLabel: ({ id, labelId }) => addLabel(projects.get(id), labelId, "projectAddLabel"),
    AofSetupInitiativeToProject: ({ input }) => operations.AofInitiativeToProjectCreate({ input }),
    AofInitiative: ({ name }) => ({ initiatives: { nodes: initiatives.filter(entry => entry.name === name).map(({ id, name }) => ({ id, name })) } }),
    AofProjectInitiatives: ({ id }) => ({ project: projects.has(id) ? { initiatives: { nodes: (projects.get(id).initiativeIds ?? []).map(entry => ({ id: entry })) } } : null }),
    AofInitiativeToProjectCreate: ({ input }) => {
      const raw = projects.get(input.projectId);
      if (!raw || !initiatives.some(entry => entry.id === input.initiativeId)) throw Object.assign(new Error("Entity not found"), { graphql: true });
      if ((raw.initiativeIds ??= []).includes(input.initiativeId)) throw Object.assign(new Error("Project is already in this initiative"), { graphql: true });
      raw.initiativeIds.push(input.initiativeId);
      return { initiativeToProjectCreate: { success: true } };
    },
    AofTeam: ({ key }) => ({
      teams: { nodes: hideTeam || key !== team.key ? [] : [{ id: team.id, key: team.key, states: { nodes: team.states }, labels: { nodes: team.issueLabels } }] },
      projectStatuses: { nodes: team.statuses },
      projectLabels: { nodes: team.projectLabels },
    }),
    AofTeamLabels: ({ id }) => ({ team: hideTeam || id !== team.id ? null : { labels: { nodes: team.issueLabels } } }),
    AofProjectLabels: () => ({ projectLabels: { nodes: team.projectLabels } }),
    AofIssues: ({ filter, after, archived }) => ({ issues: paged([...issues.values()].filter(raw => visible(raw, archived) && matches(raw, filter, "issue")).map(renderIssue), after) }),
    AofProjects: ({ filter, after, archived }) => ({ projects: paged([...projects.values()].filter(raw => visible(raw, archived) && matches(raw, filter, "project")).map(renderProject), after) }),
    // Linear answers issueRelations newest first by updatedAt and has no filter argument (219 F-04).
    AofIssueRelations: ({ after }) => ({ issueRelations: paged([...issueRelations]
      .sort((a, b) => Math.max(b.createdAt, b.archivedAt ?? -Infinity) - Math.max(a.createdAt, a.archivedAt ?? -Infinity))
      .map(relation => ({ id: relation.id, type: relation.type, updatedAt: iso(Math.max(relation.createdAt, relation.archivedAt ?? -Infinity)), issue: { id: relation.issueId }, relatedIssue: { id: relation.relatedIssueId } })), after) }),
    AofIssueCreate: ({ input }) => {
      if (issues.has(input.id)) throw Object.assign(new Error("Entity already exists"), { graphql: true });
      issues.set(input.id, { id: input.id, title: input.title, teamId: input.teamId, stateId: input.stateId, labelIds: input.labelIds ?? [],
        projectId: input.projectId ?? null, parentId: input.parentId ?? null, sortOrder: top -= 1000, updatedAt: tick(), history: [] });
      record(input.id);
      return { issueCreate: { success: true, issue: { id: input.id } } };
    },
    AofIssueUpdate: ({ id, input }) => {
      const raw = issues.get(id);
      Object.assign(raw, Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)), { updatedAt: tick() });
      record(id);
      return { issueUpdate: { success: true } };
    },
    AofProjectCreate: ({ input }) => {
      if (projects.has(input.id)) throw Object.assign(new Error("Entity already exists"), { graphql: true });
      projects.set(input.id, { id: input.id, name: input.name, teamIds: input.teamIds, statusId: input.statusId, labelIds: input.labelIds ?? [], sortOrder: input.sortOrder ?? null, updatedAt: tick() });
      return { projectCreate: { success: true, project: { id: input.id } } };
    },
    AofProjectUpdate: ({ id, input }) => {
      Object.assign(projects.get(id), Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)), { updatedAt: tick() });
      return { projectUpdate: { success: true } };
    },
    // A relation does not advance either issue's updatedAt: the worst case A1 may show.
    AofIssueRelationCreate: ({ input }) => {
      issueRelations.push({ id: `relation-${++sequence}`, type: input.type, issueId: input.issueId, relatedIssueId: input.relatedIssueId, createdAt: tick(), archivedAt: null });
      record(input.relatedIssueId);
      return { issueRelationCreate: { success: true } };
    },
    AofIssueRelationDelete: ({ id }) => {
      const relation = issueRelations.find(row => row.id === id);
      relation.archivedAt = tick();
      record(relation.relatedIssueId);
      return { issueRelationDelete: { success: true } };
    },
    AofProjectRelationCreate: ({ input }) => {
      projectRelations.push({ id: `project-relation-${++sequence}`, type: input.type, projectId: input.projectId, relatedProjectId: input.relatedProjectId, createdAt: tick(), archivedAt: null });
      return { projectRelationCreate: { success: true } };
    },
    AofProjectRelationDelete: ({ id }) => {
      projectRelations.find(row => row.id === id).archivedAt = tick();
      return { projectRelationDelete: { success: true } };
    },
    // 219/06 — the documents of a board that holds them.
    AofIssueDocuments: ({ filter }) => ({ issues: paged([...issues.values()].filter(raw => visible(raw, false) && matches(raw, filter, "issue")).map(renderIssue), null) }),
    AofProjectDocuments: ({ filter }) => ({ projects: paged([...projects.values()].filter(raw => visible(raw, false) && matches(raw, filter, "project")).map(renderProject), null) }),
    AofIssueDescription: ({ id, input }) => {
      const raw = issues.get(id);
      if (!raw) throw Object.assign(new Error("Entity not found"), { graphql: true });
      Object.assign(raw, { description: stored(input.description), updatedAt: tick() });
      record(id);
      return { issueUpdate: { success: true } };
    },
    AofProjectContent: ({ id, input }) => {
      const raw = projects.get(id);
      if (!raw) throw Object.assign(new Error("Entity not found"), { graphql: true });
      Object.assign(raw, { content: stored(input.content), updatedAt: tick() });
      return { projectUpdate: { success: true } };
    },
    AofDocumentCreate: ({ input }) => {
      const id = `document-${++sequence}`;
      documents.push({ id, title: input.title, content: stored(input.content), issueId: input.issueId ?? null, projectId: input.projectId ?? null, updatedAt: tick() });
      return { documentCreate: { success: true, document: { id } } };
    },
    AofDocumentUpdate: ({ id, input }) => {
      const document = documents.find(row => row.id === id);
      if (!document) throw Object.assign(new Error("Entity not found"), { graphql: true });
      Object.assign(document, { content: stored(input.content), updatedAt: tick() });
      return { documentUpdate: { success: true } };
    },
    AofFileUpload: ({ contentType, filename, size }) => {
      const id = ++sequence;
      uploads.push({ id, filename, contentType, size, received: null });
      return { fileUpload: { success: true, uploadFile: {
        uploadUrl: `https://fixture-uploads.linear.test/put/${id}/${filename}`,
        assetUrl: `https://uploads.linear.app/fixture/${id}/${filename}`,
        headers: [{ key: "x-fixture-upload", value: String(id) }],
      } } };
    },
  };

  const fields = () => ({
    issues: [...issues.values()], projects: [...projects.values()], issueRelations, projectRelations, documents, uploads, initiatives,
    clock, rotated: secret !== FIXTURE_SECRET, grants, tokens, sequence, edits, failAfterCreates, creates, down,
    requests: stateFile ? (logBodies ? requests : requests.map(({ variables, ...entry }) => entry)) : undefined,
  });
  async function load() {
    if (!stateFile) return;
    let saved;
    try {
      saved = JSON.parse(await readFile(stateFile, "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
    issues.clear(); for (const raw of saved.issues) issues.set(raw.id, raw);
    projects.clear(); for (const raw of saved.projects) projects.set(raw.id, raw);
    issueRelations.splice(0, Infinity, ...saved.issueRelations);
    projectRelations.splice(0, Infinity, ...saved.projectRelations);
    documents.splice(0, Infinity, ...saved.documents ?? []);
    uploads.splice(0, Infinity, ...saved.uploads ?? []);
    if (saved.initiatives) initiatives.splice(0, Infinity, ...saved.initiatives);
    requests.splice(0, Infinity, ...saved.requests ?? []);
    ({ clock, grants, tokens, sequence, edits = [], failAfterCreates = null, creates = 0, down = false } = saved);
    secret = saved.rotated ? `${FIXTURE_SECRET}-rotated` : FIXTURE_SECRET;
  }
  async function save() {
    if (stateFile) await writeFile(stateFile, JSON.stringify(fields(), null, 1));
  }
  const byRef = ref => [...issues.values()].find(raw => raw.title.startsWith(`${ref} · `)) ?? [...projects.values()].find(raw => raw.name.startsWith(`${ref} · `));
  // A teammate's edit lands either before the next request ("before"), or right after the next
  // read that returns its item ("between"), so the write that follows overwrites it.
  function applyEdit(edit) {
    const raw = edit.id ? issues.get(edit.id) ?? projects.get(edit.id) : byRef(edit.ref);
    if (!raw) return;
    // 219/06 — a teammate's edit to a document: a description, an overview, or a Linear document.
    if (edit.document) {
      const document = documents.find(row => row.title === edit.document && (row.issueId === raw.id || row.projectId === raw.id));
      if (document) Object.assign(document, { content: edit.content, updatedAt: tick() });
      raw.history?.push({ at: clock, actor: edit.actor ?? recordings.teammate });
      return;
    }
    const values = { ...edit.values };
    if (values.state) { values[raw.stateId !== undefined ? "stateId" : "statusId"] = raw.stateId !== undefined ? stateId(values.state) : statusId(values.state); delete values.state; }
    if (values.title && edit.ref) values[raw.title !== undefined ? "title" : "name"] = `${edit.ref} · ${values.title}`;
    if (raw.title === undefined && values.title) delete values.title;
    Object.assign(raw, values, { updatedAt: tick() });
    raw.history?.push({ at: clock, actor: edit.actor ?? recordings.teammate });
  }
  async function request(url, init) {
    await load();
    try {
      return await serve(url, init);
    } finally {
      await save();
    }
  }

  async function serve(url, init) {
    if (down) throw new Error("recorded outage");
    for (const edit of edits.filter(entry => entry.stage !== "between")) applyEdit(edit);
    edits = edits.filter(entry => entry.stage === "between");
    if (url.hostname === "fixture-uploads.linear.test") {
      const id = Number(url.pathname.split("/")[2]);
      const entry = uploads.find(row => row.id === id);
      requests.push({ endpoint: "upload", id, ...(init.headers?.Authorization && { authorization: true }) });
      if (!entry || init.method !== "PUT") return json({ error: "not found" }, 404);
      entry.received = Buffer.from(init.body).toString("base64");
      return new Response(null, { status: 200 });
    }
    if (url.pathname === "/oauth/token") {
      const body = new URLSearchParams(init.body);
      requests.push({ endpoint: "oauth/token", grant: body.get("grant_type"), scope: body.get("scope") });
      if (!grants || body.get("client_id") !== FIXTURE_CLIENT || body.get("client_secret") !== secret) return json({ error: "invalid_client" }, 401);
      if (refuseAdmin && body.get("scope")?.split(",").includes("admin")) return json({ error: "invalid_scope" }, 400);
      const value = `fixture-token-${tokens.length + 1}-${Math.random().toString(36).slice(2)}`;
      tokens.push({ digest: digest(value), valid: true });
      minted.push(value);
      return json({ access_token: value, token_type: "Bearer", expires_in: expiresIn ?? recordings.oauth.expires_in, scope: recordings.oauth.scope });
    }
    const presented = String(init.headers.Authorization ?? "").replace(/^Bearer /, "");
    const index = tokens.findIndex(token => token.digest === digest(presented));
    const { query, variables } = JSON.parse(init.body);
    const operation = /^(?:query|mutation) (\w+)/.exec(query)?.[1];
    requests.push({ endpoint: "graphql", operation, token: index + 1, variables: structuredClone(variables) });
    if (forced401 > 0 || index < 0 || !tokens[index].valid) {
      if (forced401 > 0) forced401--;
      return json({ errors: [{ message: "Authentication required" }] }, 401);
    }
    if (operation === "AofIssueRelations" && /\bfilter\b/u.test(query)) return json({ errors: [{ message: "Unknown argument \"filter\" on field \"Query.issueRelations\"." }] }, 400);
    if (forbid.includes(operation)) return json({ errors: [{ message: "You do not have permission to perform this action." }] });
    // A request that never reached Linear: the transport's deadline ran out before it was sent (219 F-12).
    if (failNext === operation) {
      failNext = null;
      throw new Error("recorded disconnect before the mutation reached Linear");
    }
    let data;
    try {
      data = operations[operation](variables ?? {});
    } catch (error) {
      if (error.graphql) return json({ errors: [{ message: error.message }] });
      throw error;
    }
    // Only a read that names its item by ID is AOF's read before a write; a whole-board read is not.
    // A document edit (`on: "documents"`) lands after a read of its item's documents instead.
    const documentRead = operation === "AofIssueDocuments" || operation === "AofProjectDocuments";
    if ((operation === "AofIssues" || operation === "AofProjects" || documentRead) && variables?.filter?.id?.in) {
      const returned = new Set(Object.values(data)[0].nodes.map(node => node.id));
      const landing = edits.filter(edit => edit.stage === "between" && (edit.on === "documents") === documentRead && returned.has((edit.id ? { id: edit.id } : byRef(edit.ref))?.id));
      for (const edit of landing) applyEdit(edit);
      edits = edits.filter(edit => !landing.includes(edit));
    }
    if (operation === "AofIssueCreate" || operation === "AofProjectCreate") {
      creates++;
      if (failAfterCreates != null && creates >= failAfterCreates) {
        down = true;
        throw new Error("recorded outage after a create was applied");
      }
    }
    if (loseNext === operation) {
      loseNext = null;
      throw new Error("recorded disconnect after the mutation was applied");
    }
    return json({ data });
  }

  await load();
  const defined = async values => { const base = await linearDefinition(); return { ...base, board: { ...base.board, ...board, ...values } }; };
  const adapter = createLinearAdapter(await defined(), { request, home, platform, now: () => clock });
  // Another repo's AOF on the same workspace (219/07): the same transport, its own board.repo.
  const adapterFor = async values => createLinearAdapter(await defined(values), { request, home, platform, now: () => clock });
  const setup = async (input, definition) => createLinearSetup(definition ?? await linearDefinition(), { request, home, platform, now: () => clock }).run(input);
  // Items seeded as AOF would have written them: the work type label and the repo's label.
  const add = {
    project({ id, ref, title, type = "milestone", status = "In Progress", sortOrder = Number(ref), updatedAt = clock, teamIds = [team.id], repo = recordings.repo, labels = [] }) {
      projects.set(id, { id, name: ref == null ? title : `${ref} · ${title}`, teamIds, statusId: statusId(status), labelIds: [labelId("project", type), ...(repo ? [repoLabelId("project", repo)] : []), ...labels], sortOrder, updatedAt: Date.parse(iso(updatedAt)) });
      return id;
    },
    issue({ id, ref, title, type = "story", state: stateName = "Todo", projectId = null, parentId = null, sortOrder = Number(String(ref).split("/").at(-1)), updatedAt = clock, teamId = team.id, repo = recordings.repo, labels = [] }) {
      issues.set(id, { id, title: ref == null ? title : `${ref} · ${title}`, teamId, stateId: stateId(stateName), labelIds: [labelId("issue", type), ...(repo ? [repoLabelId("issue", repo)] : []), ...labels], projectId, parentId, sortOrder, updatedAt: Date.parse(iso(updatedAt)), history: [] });
      return id;
    },
    // A workspace label a case needs: another repo's "Repo/<repo>", or a teammate's own label.
    label({ id, name, group = null }) {
      for (const [kind, rows] of [["issue", team.issueLabels], ["project", team.projectLabels]]) {
        rows.push({ id: `${kind}-${id}`, name, isGroup: false, parent: group ? { name: group } : null, description: "" });
      }
      return { issue: `issue-${id}`, project: `project-${id}` };
    },
    projectRelation({ project, dependsOn, at = clock }) {
      projectRelations.push({ id: `project-relation-${++sequence}`, type: "dependency", projectId: project, relatedProjectId: dependsOn, createdAt: Date.parse(iso(at)), archivedAt: null });
    },
    blocks({ blocker, blocked, at = clock }) {
      issueRelations.push({ id: `relation-${++sequence}`, type: "blocks", issueId: blocker, relatedIssueId: blocked, createdAt: Date.parse(iso(at)), archivedAt: null });
    },
  };
  // A change by another identity, at a given instant, as Linear records it.
  function teammate(id, values, { at = tick(), actor = recordings.teammate, bump = true } = {}) {
    const raw = issues.get(id) ?? projects.get(id);
    Object.assign(raw, values, bump ? { updatedAt: Date.parse(iso(at)) } : {});
    raw.history?.push({ at: Date.parse(iso(at)), actor });
  }
  return {
    adapter, adapterFor, setup, requests, issues, projects, issueRelations, projectRelations, documents, uploads, initiatives, team, add, teammate,
    mints: () => tokens.length,
    tokenValues: () => [...minted],
    advance: seconds => { clock += seconds * 1000; },
    at: instant => { clock = Date.parse(instant); },
    rotateSecret: () => { secret = `${FIXTURE_SECRET}-rotated`; for (const token of tokens) token.valid = false; },
    refuseGrants: () => { grants = false; },
    force401: count => { forced401 = count; },
    loseReply: operation => { loseNext = operation; },
    failBefore: operation => { failNext = operation; },
    mutations: () => requests.filter(entry => entry.operation?.includes("Create") || entry.operation?.includes("Update") || entry.operation?.includes("Delete")),
    labelId, repoLabelId, stateId, statusId,
    load, save,
  };
}
