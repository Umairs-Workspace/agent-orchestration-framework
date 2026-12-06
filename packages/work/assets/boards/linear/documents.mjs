import { LinearBoardError } from "./graphql.mjs";

// 219/ADR-007 — where the Linear template puts the documents AOF hands it. Shared code chooses the
// board-held files and hands this module names and text, never a path; the placement is the
// template's alone (FF-21901):
//
//   a top-level item's record document     → the project's overview (`content`)
//   STORY.md, then EXAMPLES.md             → the story issue's description, EXAMPLES under "## Example map"
//   a task's .feature                      → the task sub-issue's description, as one gherkin block
//   any other Markdown document            → a Linear document on the project or issue, titled by its file name
//   an embedded diagrams/<stem>.svg        → an uploaded file; the pushed text links to the upload,
//                                            and the read maps the link back to the path
//
// Frontmatter has no Linear field, so it travels in a fenced block titled `aof` at the end of the
// description or document, and the read strips it again, so the file comes back byte for byte.
// Unmeasured until the live run (219/06 task 04): whether Linear shows an uploaded SVG inline, and
// how large a description or document it accepts.
const PAGE = 50;
const EXAMPLES = "EXAMPLES.md";
const EXAMPLE_MAP = "\n## Example map\n\n";
const AOF_BLOCK = "\n```aof\n";
const FENCE = "```\n";
const GHERKIN = "```gherkin\n";
const CONTENT_TYPES = { svg: "image/svg+xml", png: "image/png" };

export const DOCUMENT_QUERIES = Object.freeze({
  issues: `query AofIssueDocuments($filter: IssueFilter, $first: Int) {
  issues(filter: $filter, first: $first) { nodes { id description documents { nodes { id title content } } } }
}`,
  projects: `query AofProjectDocuments($filter: ProjectFilter, $first: Int) {
  projects(filter: $filter, first: $first) { nodes { id content documents { nodes { id title content } } } }
}`,
  issueDescription: "mutation AofIssueDescription($id: String!, $input: IssueUpdateInput!) { issueUpdate(id: $id, input: $input) { success } }",
  projectContent: "mutation AofProjectContent($id: String!, $input: ProjectUpdateInput!) { projectUpdate(id: $id, input: $input) { success } }",
  documentCreate: "mutation AofDocumentCreate($input: DocumentCreateInput!) { documentCreate(input: $input) { success document { id } } }",
  documentUpdate: "mutation AofDocumentUpdate($id: String!, $input: DocumentUpdateInput!) { documentUpdate(id: $id, input: $input) { success } }",
  fileUpload: "mutation AofFileUpload($contentType: String!, $filename: String!, $size: Int!) { fileUpload(contentType: $contentType, filename: $filename, size: $size) { success uploadFile { uploadUrl assetUrl headers { key value } } } }",
});

function withBlock(body, frontmatter) {
  return frontmatter ? `${body}${AOF_BLOCK}${frontmatter}${FENCE}` : body;
}

function withoutBlock(text) {
  const at = text.lastIndexOf(AOF_BLOCK);
  if (at < 0 || !/```\n?$/u.test(text)) return { body: text, frontmatter: null };
  return { body: text.slice(0, at), frontmatter: text.slice(at + AOF_BLOCK.length).replace(/```\n?$/u, "") };
}

const gherkin = text => `${GHERKIN}${text}${text.endsWith("\n") ? "" : "\n"}${FENCE}`;
function scenarios(text) {
  return text.startsWith(GHERKIN) && /```\n?$/u.test(text) ? text.slice(GHERKIN.length).replace(/```\n?$/u, "") : text;
}

// A story's description is its user story, then its example map; anything else is the record alone.
function compose(kind, record, examples) {
  const story = record ?? { body: "", frontmatter: null };
  const map = kind === "issue" && examples ? `${EXAMPLE_MAP}${examples.frontmatter ?? ""}${examples.body}` : "";
  return withBlock(`${story.body}${map}`, story.frontmatter);
}

function decompose(kind, text) {
  const { body, frontmatter } = withoutBlock(text);
  const at = kind === "issue" ? body.indexOf(EXAMPLE_MAP) : -1;
  if (at < 0) return { record: { body, frontmatter }, examples: null };
  return { record: { body: body.slice(0, at), frontmatter }, examples: { body: body.slice(at + EXAMPLE_MAP.length), frontmatter: null } };
}

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
function relink(text, from, to) {
  return Object.entries(from).reduce((result, [key, value]) => value ? result.replace(new RegExp(`\\]\\(${escape(value)}\\)`, "gu"), `](${to(key)})`) : result, text);
}

export function createLinearDocuments({ send, upload }) {
  async function located(ids) {
    const found = new Map();
    for (let start = 0; start < ids.length; start += PAGE) {
      // A page as large as the IDs it names: Linear prices the size asked for (219 F-05).
      const filter = { id: { in: ids.slice(start, start + PAGE) } };
      const first = filter.id.in.length;
      for (const raw of (await send(DOCUMENT_QUERIES.issues, { filter, first })).issues.nodes) found.set(raw.id, { kind: "issue", raw });
      for (const raw of (await send(DOCUMENT_QUERIES.projects, { filter, first })).projects.nodes) found.set(raw.id, { kind: "project", raw });
    }
    return found;
  }

  // What the board holds for each item, in AOF's names; an upload's link reads as its path again.
  async function readDocuments({ items }) {
    const found = await located([...new Set(items.map(item => item.id))]);
    return { items: items.map(item => {
      const place = found.get(item.id);
      if (!place) return { id: item.id, documents: [] };
      const { kind, raw } = place;
      const back = text => relink(text, Object.fromEntries(Object.entries(item.attachments ?? {}).map(([file, url]) => [file, url])), file => file);
      const main = kind === "issue" ? raw.description : raw.content;
      const documents = [];
      if (item.task) {
        if (main) documents.push({ name: item.task, body: back(scenarios(main)), frontmatter: null });
        return { id: item.id, documents };
      }
      if (main) {
        const { record, examples } = decompose(kind, main);
        if (item.record) documents.push({ name: item.record, body: back(record.body), frontmatter: record.frontmatter });
        if (examples) documents.push({ name: EXAMPLES, body: back(examples.body), frontmatter: null });
      }
      for (const document of raw.documents?.nodes ?? []) {
        if (documents.some(entry => entry.name === document.title)) continue;
        const { body, frontmatter } = withoutBlock(document.content ?? "");
        documents.push({ name: document.title, body: back(body), frontmatter });
      }
      return { id: item.id, documents };
    }) };
  }

  // Each diagram not yet uploaded goes up once, through Linear's file upload.
  async function uploads(attachments = []) {
    const urls = {};
    const sent = [];
    for (const attachment of attachments) {
      if (attachment.url) {
        urls[attachment.path] = attachment.url;
        continue;
      }
      const filename = attachment.path.split("/").at(-1);
      const contentType = CONTENT_TYPES[filename.split(".").at(-1).toLowerCase()] ?? "application/octet-stream";
      const bytes = Buffer.from(attachment.bytes);
      const reply = (await send(DOCUMENT_QUERIES.fileUpload, { contentType, filename, size: bytes.length })).fileUpload;
      const file = reply?.uploadFile;
      if (!reply?.success || !file?.uploadUrl || !file.assetUrl) throw new LinearBoardError(`Linear did not accept the upload of ${attachment.path}.`, { code: "linear-board-upload" });
      await upload(file.uploadUrl, bytes, { "Content-Type": contentType, "Cache-Control": "public, max-age=31536000", ...Object.fromEntries((file.headers ?? []).map(({ key, value }) => [key, value])) });
      urls[attachment.path] = file.assetUrl;
      sent.push({ path: attachment.path, url: file.assetUrl });
    }
    return { urls, sent };
  }

  async function writeOne(item) {
    const place = (await located([item.id])).get(item.id);
    if (!place) throw new LinearBoardError(`Linear has no issue or project ${item.id}.`, { code: "linear-board-record" });
    const { kind, raw } = place;
    const { urls, sent } = await uploads(item.attachments);
    const linked = document => ({ ...document, body: relink(document.body ?? "", Object.fromEntries(Object.keys(urls).map(file => [file, file])), file => urls[file]) });
    const documents = new Map(item.documents.map(document => [document.name, linked(document)]));
    const describe = text => kind === "issue"
      ? send(DOCUMENT_QUERIES.issueDescription, { id: item.id, input: { description: text } })
      : send(DOCUMENT_QUERIES.projectContent, { id: item.id, input: { content: text } });
    if (item.task) {
      const task = documents.get(item.task);
      if (task) await describe(gherkin(task.body));
      return { id: item.id, outcome: "applied", uploads: sent };
    }
    const record = documents.get(item.record);
    const examples = kind === "issue" ? documents.get(EXAMPLES) : undefined;
    if (record || examples) {
      const current = decompose(kind, (kind === "issue" ? raw.description : raw.content) ?? "");
      await describe(compose(kind, record ?? current.record, examples ?? current.examples));
    }
    for (const [name, document] of documents) {
      if (name === item.record || (kind === "issue" && name === EXAMPLES)) continue;
      const content = withBlock(document.body, document.frontmatter);
      const existing = raw.documents?.nodes?.find(node => node.title === name);
      if (existing) await send(DOCUMENT_QUERIES.documentUpdate, { id: existing.id, input: { content } });
      else await send(DOCUMENT_QUERIES.documentCreate, { input: { title: name, content, [kind === "issue" ? "issueId" : "projectId"]: item.id } });
    }
    return { id: item.id, outcome: "applied", uploads: sent };
  }

  async function writeDocuments({ items }) {
    const results = [];
    for (const item of items) {
      try {
        results.push(await writeOne(item));
      } catch (error) {
        results.push({ id: item.id, outcome: error.uncertain ? "unknown" : "refused", code: error.code ?? "linear-board-operation", ...(!error.uncertain && error.message && { message: error.message }) });
      }
    }
    return { results };
  }

  return { readDocuments, writeDocuments };
}
