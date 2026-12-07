import { createHash } from "node:crypto";
import { LinearBoardError, REPO_GROUP, createLinearGraphql } from "./graphql.mjs";
import { createLinearDocuments } from "./documents.mjs";
export { setup } from "./setup.mjs";

// The Linear example (219/ADR-003). A top-level AOF item is a project in the team, a nested item an
// issue. The ref is the `<ref> · ` prefix of the name, the type a label in the definition's type label group, the
// status a workflow state (issues) or a project status (projects), mapped per type as
// "<issue state> / <project status>". The board key is the Linear ID, so a lost create is found by
// reading it. Linear cannot refuse a stale write, so the definition declares `guard: compare` and
// shared execution reads before it writes (219/ADR-002).
//
// A product spans repos on one workspace (219/ADR-008). With `board.repo` set, every item AOF writes
// carries the label "Repo/<repo>", and every read asks for that label alone, so two repos' refs never
// meet. With `board.initiative` set, every project AOF writes is added to that initiative. AOF sets
// only the work type and Repo labels and the initiative it was given, and leaves the rest alone.
//
// Rules that rest on RESEARCH's owed evidence (A1–A5) cite it; 219/01's VERIFICATION records each
// measurement. Until then: every tracked relation's timestamp advances the revision whatever A1
// shows; rank is relative order, never the raw sortOrder, whatever A2 shows; a project change is
// never marked foreign until A5 shows its history names an actor.
const PAGE = 50; // a page of 50 keeps every query well under Linear's 10,000-point limit (RESEARCH).
const OVERLAP_MS = 60_000;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const PREFIX = /^(\S+) · ([\s\S]*)$/;
const governed = ["not-started", "in-progress", "blocked", "in-review", "done"];
const prototype = ["active", "paused", "done", "abandoned"];

const ISSUE_FIELDS = `id title updatedAt archivedAt trashed sortOrder
  team { id } state { id name type } labels { nodes { id name parent { name } } }
  project { id } parent { id }
  inverseRelations { nodes { id type createdAt archivedAt issue { id } } }`;
const PROJECT_FIELDS = `id name updatedAt archivedAt trashed sortOrder status { id name type }
  labels { nodes { id name parent { name } } }
  relations { nodes { id type createdAt archivedAt relatedProject { id } } }`;
const page = `pageInfo { hasNextPage endCursor }`;

export const DOCUMENTS = Object.freeze({
  viewer: "query AofViewer { viewer { id } }",
  team: `query AofTeam($key: String!) {
  teams(filter: { key: { eq: $key } }) { nodes { id key states { nodes { id name type } } } }
  projectStatuses { nodes { id name type } }
}`,
  // The labels in reads of their own, 250 at a time, as setup reads them (measured on VoiceVox,
  // 2026-12-05): a list's default page is 50, and a workspace's labels outgrow it (219/07).
  teamLabels: "query AofTeamLabels($id: String!) { team(id: $id) { labels(first: 250) { nodes { id name isGroup parent { name } } } } }",
  projectLabels: "query AofProjectLabels { projectLabels(first: 250) { nodes { id name isGroup parent { name } } } }",
  issues: `query AofIssues($filter: IssueFilter, $first: Int, $after: String, $archived: Boolean) {
  issues(filter: $filter, first: $first, after: $after, includeArchived: $archived) { nodes { ${ISSUE_FIELDS} history(first: ${PAGE}) { nodes { createdAt actorId botActor { id } } } } ${page} }
}`,
  projects: `query AofProjects($filter: ProjectFilter, $first: Int, $after: String, $archived: Boolean) {
  projects(filter: $filter, first: $first, after: $after, includeArchived: $archived) { nodes { ${PROJECT_FIELDS} } ${page} }
}`,
  // Linear's issueRelations takes no filter; ordered by updatedAt it answers newest first (measured
  // on VoiceVox, 2026-12-06, 219 F-04), so the feed pages back only to its cursor.
  relations: `query AofIssueRelations($after: String) {
  issueRelations(first: ${PAGE}, after: $after, orderBy: updatedAt, includeArchived: true) { nodes { id type updatedAt issue { id } relatedIssue { id } } ${page} }
}`,
  issueCreate: "mutation AofIssueCreate($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { id } } }",
  issueUpdate: "mutation AofIssueUpdate($id: String!, $input: IssueUpdateInput!) { issueUpdate(id: $id, input: $input) { success } }",
  projectCreate: "mutation AofProjectCreate($input: ProjectCreateInput!) { projectCreate(input: $input) { success project { id } } }",
  projectUpdate: "mutation AofProjectUpdate($id: String!, $input: ProjectUpdateInput!) { projectUpdate(id: $id, input: $input) { success } }",
  issueRelationCreate: "mutation AofIssueRelationCreate($input: IssueRelationCreateInput!) { issueRelationCreate(input: $input) { success } }",
  issueRelationDelete: "mutation AofIssueRelationDelete($id: String!) { issueRelationDelete(id: $id) { success } }",
  projectRelationCreate: "mutation AofProjectRelationCreate($input: ProjectRelationCreateInput!) { projectRelationCreate(input: $input) { success } }",
  projectRelationDelete: "mutation AofProjectRelationDelete($id: String!) { projectRelationDelete(id: $id) { success } }",
  initiative: "query AofInitiative($name: String!) { initiatives(filter: { name: { eq: $name } }) { nodes { id name } } }",
  projectInitiatives: "query AofProjectInitiatives($id: String!) { project(id: $id) { initiatives { nodes { id } } } }",
  initiativeToProjectCreate: "mutation AofInitiativeToProjectCreate($input: InitiativeToProjectCreateInput!) { initiativeToProjectCreate(input: $input) { success } }",
});

const mappingFault = message => new LinearBoardError(message, { code: "linear-board-mapping" });
const ms = value => value == null ? -Infinity : Date.parse(value);
const reverse = (mapping, value) => Object.keys(mapping ?? {}).find(key => mapping[key] === value);
const live = relation => relation.archivedAt == null;
const slugOf = text => String(text ?? "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "item";

function changeResult(change, error) {
  return {
    key: change.key, id: change.id ?? null,
    outcome: error.uncertain ? "unknown" : "refused",
    code: error.code ?? "linear-board-operation",
    ...(!error.uncertain && error.message && { message: error.message }),
  };
}

// The revision only grows: the latest of the entity's own update and each tracked relation's
// creation or removal, so a relation that does not advance `updatedAt` still moves it (A1).
function revisionOf(raw, kind) {
  const relations = kind === "issue" ? raw.inverseRelations?.nodes ?? [] : raw.relations?.nodes ?? [];
  return Math.max(ms(raw.updatedAt), ...relations.flatMap(relation => [ms(relation.createdAt), ms(relation.archivedAt)]));
}

export function createLinearAdapter(definition, transport = {}) {
  const { board, mappings } = definition;
  for (const key of ["team", "labelGroup", "backlog"]) {
    if (!board[key]) throw mappingFault(`The Linear definition requires board.${key}.`);
  }
  const { send, upload } = createLinearGraphql(transport);
  const now = transport.now ?? Date.now;
  const statusPart = (type, status, kind) => {
    const value = mappings.states[type]?.[status];
    if (value == null) return null;
    const [issue, project = issue] = value.split(" / ");
    return kind === "issue" ? issue : project;
  };

  async function pages(document, field, variables) {
    const nodes = [];
    let after = null;
    for (;;) {
      const data = await send(document, { ...variables, after });
      const result = data[field];
      nodes.push(...result.nodes);
      if (!result.pageInfo?.hasNextPage) return nodes;
      after = result.pageInfo.endCursor;
    }
  }

  let teamLoad;
  function team() {
    teamLoad ??= loadTeam().catch(error => { teamLoad = null; throw error; });
    return teamLoad;
  }
  async function loadTeam() {
    let data;
    try {
      data = await send(DOCUMENTS.team, { key: board.team });
    } catch (error) {
      if (error.code !== "linear-board-graphql") throw error;
      data = null;
    }
    const found = data?.teams?.nodes?.[0];
    if (!found) throw new LinearBoardError(`The Linear app cannot reach team ${board.team}. Add the app to the team, or check the team key.`, { code: "linear-board-access" });
    const issueLabels = (await send(DOCUMENTS.teamLabels, { id: found.id })).team?.labels?.nodes ?? [];
    const projectLabels = (await send(DOCUMENTS.projectLabels)).projectLabels.nodes;
    const labels = nodes => new Map(nodes.filter(label => !label.isGroup && label.parent?.name).map(label => [`${label.parent.name}/${label.name}`, label.id]));
    const groups = nodes => new Set(nodes.filter(label => label.isGroup).map(label => label.name));
    const loaded = {
      id: found.id,
      states: new Map(found.states.nodes.map(state => [state.name, state])),
      statuses: new Map(data.projectStatuses.nodes.map(status => [status.name, status])),
      issueLabels: labels(issueLabels), issueGroups: groups(issueLabels),
      projectLabels: labels(projectLabels), projectGroups: groups(projectLabels),
      repo: null,
    };
    // A read without the repo's label would answer every repo's items, so none is made without it.
    if (board.repo) {
      const name = `${REPO_GROUP}/${board.repo}`;
      loaded.repo = { issue: loaded.issueLabels.get(name), project: loaded.projectLabels.get(name) };
      if (!loaded.repo.issue || !loaded.repo.project) throw mappingFault(`The workspace has no label "${name}" for issues and projects. Run "aof work board init linear" to create it.`);
    }
    return loaded;
  }

  // The product's initiative, looked up once and only by writes: a read never needs it.
  let initiativeLoad;
  function initiative() {
    initiativeLoad ??= send(DOCUMENTS.initiative, { name: board.initiative }).then(data => data.initiatives.nodes[0]?.id ?? null)
      .catch(error => { initiativeLoad = null; throw error; });
    return initiativeLoad;
  }

  let actor;
  async function appActor() {
    actor ??= send(DOCUMENTS.viewer).then(data => data.viewer.id).catch(error => { actor = null; throw error; });
    return actor;
  }

  // Everything the mapping names, checked once before the first write: a gap is an administrator's
  // setup, named rather than half-written (219/01 R2).
  async function mappingGaps() {
    const t = await team();
    const gaps = [];
    const need = (present, message) => { if (!present && !gaps.includes(message)) gaps.push(message); };
    need(t.states.has(board.backlog), `Team ${board.team} has no workflow state "${board.backlog}" for issues.`);
    need(t.statuses.has(board.backlog), `The workspace has no project status "${board.backlog}".`);
    for (const type of Object.keys(mappings.types)) {
      for (const status of type === "prototype" ? prototype : governed) {
        if (type !== "prototype") {
          const state = statusPart(type, status, "issue");
          need(state != null && t.states.has(state), `Team ${board.team} has no workflow state "${state ?? `${type} ${status}`}" for issues.`);
        }
        const projectStatus = statusPart(type, status, "project");
        need(projectStatus != null && t.statuses.has(projectStatus), `The workspace has no project status "${projectStatus ?? `${type} ${status}`}".`);
      }
    }
    need(t.issueGroups.has(board.labelGroup) && t.projectGroups.has(board.labelGroup), `Team ${board.team} has no label group "${board.labelGroup}" for issues and projects.`);
    for (const label of Object.values(mappings.types)) {
      const name = `${board.labelGroup}/${label}`;
      need(t.issueLabels.has(name) && t.projectLabels.has(name), `Team ${board.team} has no label "${name}" for issues and projects.`);
    }
    need(!board.initiative || await initiative(), `The workspace has no initiative "${board.initiative}".`);
    return gaps;
  }
  let mappingCheck;
  function checkMapping() {
    mappingCheck ??= mappingGaps().then(gaps => {
      if (gaps.length) throw mappingFault(gaps.join(" "));
    }).catch(error => { mappingCheck = null; throw error; });
    return mappingCheck;
  }

  // Every read is this repo's: `anyRepo` is only for an item's own labels before AOF writes it.
  const mine = (t, kind) => t.repo && { labels: { some: { id: { eq: t.repo[kind] } } } };
  const issueFilter = (t, extra, anyRepo = false) => ({ team: { id: { eq: t.id } }, ...(!anyRepo && mine(t, "issue")), ...extra });
  const projectFilter = (t, extra, anyRepo = false) => ({ accessibleTeams: { id: { eq: t.id } }, ...(!anyRepo && mine(t, "project")), ...extra });
  // Linear prices a page by the size it asks for, not by what it returns: a projects page of 50 costs
  // 10,000 points whether it finds one project or none (A3, F-05). A read by ID asks for as many rows
  // as it names, so reading one issue costs hundreds of points, not twenty thousand.
  const firstFor = extra => Math.min(PAGE, Math.max(1, extra?.id?.in?.length ?? PAGE));
  async function fetchIssues(t, extra, archived = false, anyRepo = false) { return pages(DOCUMENTS.issues, "issues", { filter: issueFilter(t, extra, anyRepo), first: firstFor(extra), archived }); }
  async function fetchProjects(t, extra, archived = false, anyRepo = false) { return pages(DOCUMENTS.projects, "projects", { filter: projectFilter(t, extra, anyRepo), first: firstFor(extra), archived }); }
  const present = raw => !raw.trashed && raw.archivedAt == null;

  function identify(raw, kind) {
    const name = kind === "issue" ? raw.title : raw.name;
    const match = PREFIX.exec(name ?? "");
    const labels = raw.labels?.nodes ?? [];
    const label = labels.find(candidate => candidate.parent?.name === board.labelGroup)?.name;
    return { ref: match?.[1], title: match?.[2], type: reverse(mappings.types, label), label };
  }

  // Rank is the AOF number an item holds among its linked siblings, ordered by sortOrder. Linear
  // may rebalance sortOrder itself (A2), which keeps the order and so keeps every rank.
  function ranks(entries) {
    const groups = new Map();
    for (const entry of entries) {
      if (entry.number == null || entry.ref == null) continue;
      const group = groups.get(entry.group) ?? [];
      group.push(entry);
      groups.set(entry.group, group);
    }
    const rank = new Map();
    for (const group of groups.values()) {
      const numbers = group.map(entry => Number(entry.number)).sort((a, b) => a - b);
      group.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || Number(a.number) - Number(b.number));
      group.forEach((entry, index) => rank.set(entry.raw.id, numbers[index]));
    }
    return rank;
  }

  function entryOf(raw, kind) {
    const { ref, title, type, label } = identify(raw, kind);
    const place = kind === "issue" ? raw.state : raw.status;
    const backlog = place?.type === "backlog";
    const status = backlog ? "not-started"
      : type == null ? undefined
        : reverse(Object.fromEntries(Object.keys(mappings.states[type] ?? {}).map(key => [key, statusPart(type, key, kind)])), place?.name);
    const number = backlog || ref == null ? null : ref.split("/").at(-1);
    const parentId = kind === "issue" ? raw.parent?.id ?? raw.project?.id ?? null : null;
    const dependsIds = (kind === "issue"
      ? (raw.inverseRelations?.nodes ?? []).filter(relation => live(relation) && relation.type === "blocks").map(relation => relation.issue.id)
      : (raw.relations?.nodes ?? []).filter(relation => live(relation) && relation.type === "dependency").map(relation => relation.relatedProject.id)).sort();
    const message = ref == null ? "a missing ref" : type == null ? `an unmapped type label ${label ?? "(none)"}` : status == null ? `an unmapped ${type} status ${place?.name}` : null;
    return {
      raw, kind, ref, title, type, status, number, parentId, dependsIds,
      group: kind === "project" ? "projects" : parentId, sortOrder: raw.sortOrder,
      membership: backlog ? "backlog" : "active", message,
    };
  }

  async function siblingsOf(t, entries) {
    const extra = [];
    const groups = new Set(entries.filter(entry => entry.number != null).map(entry => entry.group));
    if (groups.has("projects")) extra.push(...(await fetchProjects(t)).map(raw => entryOf(raw, "project")));
    for (const group of groups) {
      if (group === "projects" || group == null) continue;
      const issues = await fetchIssues(t, { or: [{ parent: { id: { eq: group } } }, { project: { id: { eq: group } }, parent: { null: true } }] });
      extra.push(...issues.map(raw => entryOf(raw, "issue")));
    }
    return extra.filter(entry => present(entry.raw));
  }

  // The refs of related items that are present, and which related IDs are this repo's at all,
  // archived ones included. Another repo's item is neither: its relation is not read.
  async function refsOf(t, ids, known) {
    const ours = new Set(known.keys());
    const missing = [...new Set(ids)].filter(id => id != null && !known.has(id));
    if (missing.length) {
      for (const [kind, raws] of [["issue", await fetchIssues(t, { id: { in: missing } }, true)], ["project", await fetchProjects(t, { id: { in: missing } }, true)]]) {
        for (const raw of raws) {
          ours.add(raw.id);
          if (present(raw)) known.set(raw.id, identify(raw, kind).ref);
        }
      }
    }
    return { refs: known, ours };
  }

  async function readItems({ ids, keys } = {}) {
    const t = await team();
    const wanted = ids ?? keys;
    if (wanted?.length === 0) return { items: [], missingIds: [] };
    const filter = wanted ? { id: { in: [...new Set(wanted)] } } : {};
    const entries = [
      ...(await fetchIssues(t, filter)).filter(present).map(raw => entryOf(raw, "issue")),
      ...(await fetchProjects(t, filter)).filter(present).map(raw => entryOf(raw, "project")),
    ];
    const rank = ranks(wanted ? [...entries, ...await siblingsOf(t, entries)] : entries);
    const { refs, ours } = await refsOf(t, entries.flatMap(entry => [entry.parentId, ...entry.dependsIds]), new Map(entries.map(entry => [entry.raw.id, entry.ref])));
    const items = entries.map(entry => ({
      id: entry.raw.id, revision: revisionOf(entry.raw, entry.kind), key: entry.raw.id,
      ref: entry.ref, number: entry.number, type: entry.type, slug: slugOf(entry.title ?? entry.raw.id),
      title: entry.title, status: entry.status, membership: entry.membership,
      rank: entry.number == null ? null : rank.get(entry.raw.id) ?? Number(entry.number),
      parent: refs.get(entry.parentId) ?? null, parentId: entry.parentId,
      depends: entry.dependsIds.map(id => refs.get(id)).filter(ref => typeof ref === "string"), dependsIds: entry.dependsIds.filter(id => ours.has(id)),
      entity: entry.kind,
      ...(entry.membership === "backlog" && { backlog: "" }),
      ...(entry.message && { fault: { code: "linear-board-record", message: `Linear ${entry.kind} ${entry.raw.id} has ${entry.message}.` } }),
    })).sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || String(a.ref).localeCompare(String(b.ref)));
    const found = new Set(items.map(item => item.id));
    const token = createHash("sha256").update(JSON.stringify(items.map(({ id, revision }) => [id, revision]))).digest("hex");
    return { items, missingIds: (wanted ?? []).filter(id => !found.has(id)), token };
  }

  // The feed reads issues and projects updated since the cursor, with an overlap, archived and
  // trashed rows included, and the relations created or removed since; anything at or before the
  // cursor was reported already. A cursor this adapter did not write is lost coverage.
  async function readChanges({ cursor } = {}) {
    const t = await team();
    if (cursor == null) return { changes: [], cursor: new Date(now()).toISOString(), coverage: true };
    if (typeof cursor !== "string" || !ISO.test(cursor) || !Number.isFinite(Date.parse(cursor))) return { changes: [], cursor, coverage: false };
    const since = Date.parse(cursor);
    const from = new Date(since - OVERLAP_MS).toISOString();
    const app = await appActor();
    const issues = new Map((await fetchIssues(t, { updatedAt: { gt: from } }, true)).map(raw => [raw.id, raw]));
    const touched = [];
    for (let after = null; ;) {
      const { issueRelations: result } = await send(DOCUMENTS.relations, { after });
      const recent = result.nodes.filter(relation => ms(relation.updatedAt) > ms(from));
      touched.push(...recent.map(relation => relation.relatedIssue?.id).filter(id => id != null && !issues.has(id)));
      if (recent.length < result.nodes.length || !result.pageInfo?.hasNextPage) break;
      after = result.pageInfo.endCursor;
    }
    if (touched.length) for (const raw of await fetchIssues(t, { id: { in: [...new Set(touched)] } }, true)) issues.set(raw.id, raw);
    const projects = await fetchProjects(t, { updatedAt: { gt: from } }, true);
    const changes = [];
    let high = since;
    for (const [kind, raw] of [...[...issues.values()].map(raw => ["issue", raw]), ...projects.map(raw => ["project", raw])]) {
      const revision = revisionOf(raw, kind);
      if (!(revision > since)) continue;
      high = Math.max(high, revision);
      const foreign = kind === "issue" && (raw.history?.nodes ?? []).some(entry => ms(entry.createdAt) > since && (entry.actorId ?? entry.botActor?.id) !== app);
      changes.push({ id: raw.id, revision, deleted: !present(raw), ...(foreign && { foreign: true }) });
    }
    return { changes, cursor: new Date(high).toISOString(), coverage: true };
  }

  // What each related ID is: an issue or a project, with its ref and project.
  async function lookup(t, ids) {
    const found = new Map();
    const wanted = [...new Set(ids.filter(id => id != null))];
    if (!wanted.length) return found;
    for (const raw of await fetchIssues(t, { id: { in: wanted } })) found.set(raw.id, { kind: "issue", ref: identify(raw, "issue").ref, projectId: raw.project?.id ?? null });
    for (const raw of await fetchProjects(t, { id: { in: wanted } })) found.set(raw.id, { kind: "project", ref: identify(raw, "project").ref });
    return found;
  }

  const relationRefusal = (ref, kind, other, otherKind) => new LinearBoardError(
    `${ref} is ${kind === "issue" ? "an issue" : "a project"} and ${other} is ${otherKind === "issue" ? "an issue" : "a project"}; Linear relates an issue only to an issue and a project only to a project.`,
    { code: "linear-board-relation-unsupported" });

  function valuesFor(t, change, kind) {
    if (mappings.types[change.type] == null) throw mappingFault(`The Linear definition maps no type ${change.type}.`);
    const backlog = change.membership === "backlog";
    const place = backlog ? board.backlog : statusPart(change.type, change.status, kind);
    const placeId = (kind === "issue" ? t.states : t.statuses).get(place)?.id;
    if (place == null || placeId == null) throw mappingFault(`The Linear definition has no ${kind === "issue" ? "workflow state" : "project status"} for ${change.type} ${change.status}.`);
    return {
      [kind === "issue" ? "title" : "name"]: `${change.ref} · ${change.title}`,
      [kind === "issue" ? "stateId" : "statusId"]: placeId,
      sortOrder: backlog ? null : change.rank,
    };
  }

  // The labels AOF owns on an item: its work type and its repo. Any other label is a teammate's and
  // is kept; only a work type label other than the item's own is taken off (219/ADR-008).
  function labelsFor(t, change, kind, current) {
    const type = (kind === "issue" ? t.issueLabels : t.projectLabels).get(`${board.labelGroup}/${mappings.types[change.type]}`);
    const owned = [type, ...(t.repo ? [t.repo[kind]] : [])];
    const kept = (current?.labels?.nodes ?? []).filter(label => label.parent?.name !== board.labelGroup || label.id === type).map(label => label.id);
    return [...new Set([...kept, ...owned])];
  }
  const sameSet = (a, b) => a.length === b.length && a.every(value => b.includes(value));

  async function fileUnderInitiative(id) {
    const initiativeId = await initiative();
    const data = await send(DOCUMENTS.projectInitiatives, { id });
    if ((data.project?.initiatives?.nodes ?? []).some(entry => entry.id === initiativeId)) return;
    await send(DOCUMENTS.initiativeToProjectCreate, { input: { initiativeId, projectId: id } });
  }

  async function applyOne(t, change) {
    const kind = change.parentId != null ? "issue" : "project";
    const related = await lookup(t, [change.parentId, ...(change.dependsIds ?? [])]);
    for (const id of change.dependsIds ?? []) {
      const target = related.get(id);
      if (target && target.kind !== kind) throw relationRefusal(change.ref, kind, target.ref ?? id, target.kind);
    }
    const input = valuesFor(t, change, kind);
    let current = null;
    if (change.id != null) [current] = kind === "issue" ? await fetchIssues(t, { id: { in: [change.id] } }, false, true) : await fetchProjects(t, { id: { in: [change.id] } }, false, true);
    const labelIds = labelsFor(t, change, kind, current);
    if (!current || !sameSet(labelIds, (current.labels?.nodes ?? []).map(label => label.id))) input.labelIds = labelIds;
    if (kind === "issue") {
      const parent = related.get(change.parentId);
      Object.assign(input, parent?.kind === "project" ? { projectId: change.parentId, parentId: null } : { parentId: change.parentId, projectId: parent?.projectId ?? null });
    }
    let id = change.id;
    if (id == null) {
      id = change.correlationKey ?? change.key;
      // A2, measured: a create ignores its sortOrder and puts the item at the top of its column;
      // an update keeps it. So the item is created without its ref, which keeps it out of its
      // siblings' ranks, and one update then names it and sets its rank together. A create whose
      // update was lost is found by its key and finished by the next publication.
      const field = kind === "issue" ? "title" : "name";
      await send(kind === "issue" ? DOCUMENTS.issueCreate : DOCUMENTS.projectCreate, {
        input: { ...input, [field]: change.title, sortOrder: undefined, id, ...(kind === "issue" ? { teamId: t.id } : { teamIds: [t.id] }) },
      });
      await send(kind === "issue" ? DOCUMENTS.issueUpdate : DOCUMENTS.projectUpdate, { id, input: { [field]: input[field], sortOrder: input.sortOrder } });
    } else {
      await send(kind === "issue" ? DOCUMENTS.issueUpdate : DOCUMENTS.projectUpdate, { id, input });
    }
    if (kind === "project" && board.initiative) await fileUnderInitiative(id);
    if (change.dependsIds !== undefined) {
      const existing = kind === "issue"
        ? (current?.inverseRelations?.nodes ?? []).filter(relation => live(relation) && relation.type === "blocks").map(relation => [relation.id, relation.issue.id])
        : (current?.relations?.nodes ?? []).filter(relation => live(relation) && relation.type === "dependency").map(relation => [relation.id, relation.relatedProject.id]);
      // Only a relation between this repo's items is AOF's to remove; one to another repo's item is kept.
      const { ours } = await refsOf(t, existing.map(([, other]) => other), new Map());
      for (const [relationId, other] of existing) {
        if (!change.dependsIds.includes(other) && ours.has(other)) await send(kind === "issue" ? DOCUMENTS.issueRelationDelete : DOCUMENTS.projectRelationDelete, { id: relationId });
      }
      for (const other of change.dependsIds) {
        if (existing.some(([, linked]) => linked === other)) continue;
        await send(kind === "issue" ? DOCUMENTS.issueRelationCreate : DOCUMENTS.projectRelationCreate, {
          input: kind === "issue" ? { issueId: other, relatedIssueId: id, type: "blocks" } : { projectId: id, relatedProjectId: other, type: "dependency", anchorType: "end", relatedAnchorType: "start" },
        });
      }
    }
    const [after] = (await readItems({ ids: [id] })).items;
    return { key: change.key, id, revision: after?.revision ?? null, outcome: "applied" };
  }

  async function applyChanges({ changes }) {
    const results = [];
    let t;
    try {
      t = await team();
      await checkMapping();
    } catch (error) {
      return { results: changes.map(change => changeResult(change, error)) };
    }
    for (const change of changes) {
      try {
        results.push(await applyOne(t, change));
      } catch (error) {
        results.push(changeResult(change, error));
      }
    }
    return { results };
  }

  // The same mapping as a write, answered per change and writing nothing. A relation names the
  // planned change it points at by its key (219/02).
  async function dryRun({ changes }) {
    await team();
    const gaps = await mappingGaps();
    const byKey = new Map(changes.map(change => [change.key, change]));
    const kindOf = change => change.parentId != null ? "issue" : "project";
    return { results: changes.map(change => {
      if (mappings.types[change.type] == null) return { key: change.key, representable: false, reason: `the Linear definition maps no type ${change.type}` };
      if (gaps.length) return { key: change.key, representable: false, reason: gaps.join(" ") };
      const kind = kindOf(change);
      const refused = (change.dependsIds ?? []).flatMap(key => {
        const target = byKey.get(key);
        if (!target || kindOf(target) === kind) return [];
        return [{ relation: "depends", key, reason: relationRefusal(change.ref, kind, target.ref, kindOf(target)).message }];
      });
      return { key: change.key, representable: true, refused };
    }) };
  }

  async function accessProbe() {
    const t = await team();
    await send(DOCUMENTS.issues, { filter: issueFilter(t, {}), first: 1, archived: false, after: null });
    return { ok: true };
  }

  // The documents of a board that holds them (219/ADR-007), placed by documents.mjs.
  const { readDocuments, writeDocuments } = createLinearDocuments({ send, upload });

  return { readItems, readChanges, applyChanges, dryRun, accessProbe, readDocuments, writeDocuments };
}

const adapters = new Map();
function selected({ definition }) {
  const key = JSON.stringify(definition);
  if (!adapters.has(key)) adapters.set(key, createLinearAdapter(definition));
  return adapters.get(key);
}
export const readItems = (input, context) => selected(context).readItems(input);
export const readChanges = (input, context) => selected(context).readChanges(input);
export const applyChanges = (input, context) => selected(context).applyChanges(input);
export const previewChanges = (input, context) => selected(context).dryRun(input);
export const accessProbe = (input, context) => selected(context).accessProbe(input);
export const readDocuments = (input, context) => selected(context).readDocuments(input);
export const writeDocuments = (input, context) => selected(context).writeDocuments(input);
