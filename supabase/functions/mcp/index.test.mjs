// Does mcp/index.ts actually LOAD, and do its tools actually REGISTER?
//
// Run (Node 24+, no Deno toolchain needed):
//   node --experimental-strip-types --test supabase/functions/mcp/index.test.mjs
//
// ===========================================================================
// WHY THIS FILE EXISTS
// ===========================================================================
// On 2026-09-01 the deployed function threw on EVERY request:
//
//   ReferenceError: RUN_STATUS is not defined
//       at createMcpServer (.../mcp/index.ts:768:15)
//
// 125 tests had passed on that build. They could not have caught it: every
// other test loads a HANDLER module (dj-courier.ts, dj-reads.ts, ...) with
// platform.ts stubbed. NOTHING loaded index.ts, so nothing ever executed the
// tool REGISTRATION code where the fault was.
//
// The module even booted cleanly - 70-120ms - because `const` is not hoisted:
// the missing binding only throws when createMcpServer() runs, on first
// dispatch. A green deploy, a healthy boot, and a dead function.
//
// So this asserts the two things the other tests structurally cannot:
//   1. index.ts evaluates at module scope without throwing;
//   2. createMcpServer() runs to completion and registers the expected tools.
//
// EXTERNAL packages are stubbed; the REAL sibling tool modules are kept, so an
// export/import mismatch between index.ts and dj-courier.ts is still caught -
// which is precisely the class VALID_RUN_STATUS belonged to.
// ===========================================================================

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readdirSync, readFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOLS = join(HERE, "..", "_shared", "tools");

// Chainable stand-in for zod: every access and call returns something both
// callable and property-accessible, so z.string().optional().describe(...) and
// z.coerce.number() both work without the real library.
const ZOD_STUB = `
const chain = () => new Proxy(function () { return chain(); }, {
  get: (_t, k) => (k === "then" ? undefined : chain()),
  apply: () => chain(),
});
export const z = chain();
`;

const MCP_STUB = `
globalThis.__registered = [];
export const McpServer = class {
  registerTool(name, cfg, handler) {
    globalThis.__registered.push({ name, cfg, handler });
    return this;
  }
  connect() { return Promise.resolve(); }
};
`;

// A stub value must survive anything a module does to it at load time:
// property access, calling, chaining, and `new` - sam-authoring.ts constructs
// Ajv and calls .addSchema() at module scope. A plain function stub returns {}
// from `new`, and the next property access dies.
const CHAIN = `
const chain = () => new Proxy(function () { return chain(); }, {
  get: (_t, k) => {
    if (k === "then") return undefined;                  // not a thenable
    if (k === Symbol.toPrimitive) return () => "stub";   // survives \`\${x}\`
    if (k === Symbol.toStringTag) return "stub";
    if (k === "toString" || k === "valueOf") return () => "stub";
    return chain();
  },
  apply: () => chain(),
  construct: () => chain(),
});
`;
const named = (names) => CHAIN +
  names.map((n) => `export const ${n} = chain();`).join("\n");
const DEFAULT_STUB = CHAIN + "export default chain();";

let registered;

test("mcp/index.ts LOADS and REGISTERS - the thing the other tests could not check", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mcp-index-"));
  mkdirSync(dir, { recursive: true });

  const stubs = new Map();
  // Every module is written flat into one directory, so a kept import is
  // rewritten to "./<basename>" and an external one to "./stub_N.ts".
  //
  // ⚠️ SCOPE: only the dj-*.ts modules are kept REAL. sam-authoring.ts builds an
  // Ajv instance at module scope and is not worth stubbing around; it is
  // replaced like any external. So this test catches an export/import mismatch
  // between index.ts and the DJ modules - the class that broke - but NOT one
  // against the SAM or alfred modules. Stated rather than left to be assumed
  // from a green run.
  const keep = new Set(readdirSync(TOOLS).filter((f) => f.startsWith("dj-") && f.endsWith(".ts")));

  const neutralise = (src) => {
    const rewrite = (whole, names, spec, isDefault) => {
      const base = spec.split("/").pop();
      if (keep.has(base)) return whole.replace(spec, `./${base}`);
      let id = [...stubs.entries()].find(([, v]) => v.spec === spec)?.[0];
      if (!id) {
        id = `stub_${stubs.size}`;
        stubs.set(id, { spec, kind: spec === "zod" ? "zod"
          : names.includes("McpServer") ? "mcp"
          : isDefault ? "default" : "named", names: new Set() });
      }
      // UNION the names across every file importing this module. Reusing the
      // first importer's list left later importers missing an export - which is
      // itself the "two lists of the same thing" failure this test exists for.
      if (!isDefault) {
        for (const n of names.split(",").map((x) => x.trim().split(/\s+as\s+/).pop()).filter(Boolean)) {
          stubs.get(id).names.add(n);
        }
      }
      return whole.replace(spec, `./${id}.ts`);
    };
    // `A?` tolerates an import-attributes clause - `with { type: "json" }` or
    // the older `assert { ... }`. Without it a JSON import slips through
    // unrewritten and resolves against the temp directory.
    const A = String.raw`(?:\s*(?:with|assert)\s*\{[^}]*\})?\s*;`;
    return src
      .replace(new RegExp('^import "[^"]*"' + A + String.raw`\s*$`, "gm"), "")
      .replace(new RegExp(String.raw`import\s*\{([^}]*)\}\s*from\s*"([^"]+)"` + A, "g"),
        (w, n, s) => rewrite(w, n, s, false))
      .replace(new RegExp(String.raw`import\s+(\w+)\s+from\s*"([^"]+)"` + A, "g"),
        (w, n, s) => rewrite(w, n, s, true));
  };

  for (const f of keep) {
    writeFileSync(join(dir, f), neutralise(readFileSync(join(TOOLS, f), "utf-8")));
  }
  writeFileSync(join(dir, "index.probe.ts"),
    neutralise(readFileSync(join(HERE, "index.ts"), "utf-8")));
  for (const [id, s] of stubs) {
    const body = s.kind === "zod" ? ZOD_STUB
      : s.kind === "mcp" ? MCP_STUB
      : s.kind === "default" ? DEFAULT_STUB
      : named([...s.names]);
    writeFileSync(join(dir, `${id}.ts`), body);
  }

  globalThis.__registered = [];
  // index.ts ends with Deno.serve(app.fetch). Give it a Deno that records the
  // call instead of binding a port - the handler is what we want, not a server.
  globalThis.Deno = {
    serve: (h) => { globalThis.__served = h; return { finished: Promise.resolve() }; },
    env: { get: () => "stub" },
  };

  // THE ASSERTION. This evaluates index.ts at module scope: a missing top-level
  // binding, a bad import, a syntax error all surface right here.
  const mod = await import(pathToFileURL(join(dir, "index.probe.ts")).href);

  // ...and this executes the registration body, where RUN_STATUS was used.
  assert.equal(typeof mod.createMcpServer, "function",
    "createMcpServer must be EXPORTED so this test can run it. An unexercised " +
    "registration path is how a dead function ships green.");
  mod.createMcpServer("test-token");

  registered = globalThis.__registered;
  assert.ok(registered.length > 20, `expected the full tool surface, got ${registered.length}`);
});

test("every tool that reads the shared status enum registers", () => {
  // These three use RUN_STATUS. A missing or stale binding kills all of them.
  for (const name of ["create_platform_run", "update_platform_run", "get_platform_runs"]) {
    assert.ok(registered.some((r) => r.name === name), `${name} not registered`);
  }
});

test("switchboard git: project_code is advertised, the reply says the result arrives by itself", () => {
  const get = registered.find((r) => r.name === "get_switchboard_run");
  assert.deepEqual(Object.keys(get.cfg.inputSchema).sort(), ["action_id", "project_code", "run_id"]);
  assert.match(get.cfg.description, /succeeded means the command ran and exited 0/);
  const q = registered.find((r) => r.name === "queue_switchboard_git");
  assert.match(q.cfg.description, /arrives in this chat by itself/);
  assert.match(q.cfg.description, /check the git run/);
  assert.doesNotMatch(q.cfg.description, /send git/);
});

// sb3 B3: queue_switchboard_git's schema is z.object({...}).strict(), so with zod stubbed its keys are read from the
// registration source.
const gitSchemaBlock = () => {
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  const block = src.split(`server.registerTool(\n    "queue_switchboard_git",`)[1].split("server.registerTool(")[0];
  const schema = block.split("inputSchema: z.object({")[1].split("}).strict(),")[0];
  return { block, schema, keys: [...schema.matchAll(/^\s{8}(\w+): z\./gm)].map((m) => m[1]).sort() };
};

test("switchboard s86k: gitnewtree advertises repo", () => {
  const q = registered.find((r) => r.name === "queue_switchboard_git");
  assert.ok(gitSchemaBlock().keys.includes("repo"));
  assert.match(q.cfg.description, /gitnewtree takes install and repo: FILL IN repo/);
  assert.match(q.cfg.description, /C:\\Users\\Alex\\projects\\alfred-v5/);
});

test("switchboard s86pa: sf_check issues its link; sb_setup asks first and states D2", () => {
  const get = registered.find((r) => r.name === "get_switchboard_run");
  assert.match(get.cfg.description, /For kind sf_check, the same/);
  assert.match(get.cfg.description, /or its link expired unclicked/);
  assert.match(get.cfg.description, /For kind sb_setup, the same/);
  const sf = registered.find((r) => r.name === "queue_switchboard_sf_check");
  assert.deepEqual(Object.keys(sf.cfg.inputSchema).sort(), ["alias", "chat_url", "check", "metadata_type", "project_code"]);
  assert.match(sf.cfg.description, /issue its single-use approval link in the same call/);
  assert.match(sf.cfg.description, /Nothing runs until Alex clicks Approve/);
  assert.match(sf.cfg.description, /Returns \{ action_id, url, expires_at, headline, payload, next \}/);
  assert.match(sf.cfg.description, /sf <action id> done or failed/);
  assert.doesNotMatch(sf.cfg.description, /NO LINK|queued_line|sf <action id> queued/);
  const sb = registered.find((r) => r.name === "queue_switchboard_sb_setup");
  assert.match(sb.cfg.description, /FIRST ASK ALEX THE QUESTIONS IN THE CHAT/);
  assert.match(sb.cfg.description, /never production/);
  assert.match(sb.cfg.description, /exactly one org/);
  assert.match(sb.cfg.description, /--org-setup <alias>:type=..,login=..,cli-deploy=..,shared=../);
  assert.ok(!Object.keys(sb.cfg.inputSchema).some((k) => /contract/i.test(k)));
  // 7b.1 s11: no read level, and no vault or domain settings by link.
  assert.doesNotMatch(sb.cfg.description, /level=|objects or metadata/);
  assert.match(sb.cfg.description, /there is no read level/);
  assert.match(sb.cfg.description, /the link sends no vault, domain or production settings/);
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  const sbBlock = src.slice(src.indexOf('"queue_switchboard_sb_setup"'), src.indexOf("queueSwitchboardSbSetupTool, args"));
  assert.doesNotMatch(sbBlock, /\n\s+level: z\./);
});

test("switchboard s86aa: sb_setup says which settings each command requires", () => {
  const sb = registered.find((r) => r.name === "queue_switchboard_sb_setup");
  assert.match(sb.cfg.description, /every org needs alias, type, login, cli_deploy and shared/);
  assert.match(sb.cfg.description, /org add: client and exactly one org; sandboxes and integration_ok are optional/);
  assert.match(sb.cfg.description, /name \(the panel's display name, at most 60 characters\), sandboxes \(all or a list\) and integration_ok/);
  assert.match(sb.cfg.description, /ask Alex for all of them at once/);
  // z is a stub here, so the schema's describe() text is read from the source.
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  for (const k of ["name", "sandboxes", "integration_ok"]) assert.match(src, new RegExp(`\\n\\s+${k}: z\\..*describe\\("client start: required`), k);
});

test("switchboard s87e: get_claim_state says it is posted on change, not a heartbeat", () => {
  const t = registered.find((r) => r.name === "get_claim_state");
  assert.deepEqual(Object.keys(t.cfg.inputSchema).sort(), ["project_code", "repo"]);
  assert.match(t.cfg.description, /LAST CLAIM CHANGE/);
  assert.match(t.cfg.description, /never on a timer, so an old posted_at means nothing has changed since, not that it is stale/);
  assert.match(t.cfg.description, /get_claim_blocks is different: the history of block episodes/);
  assert.match(t.cfg.description, /overwatch posting off \(the client Salesforce repos, for now\) don't appear/);
});

test("switchboard s90d: queue_switchboard_git takes then_send and says what a chain replaces", () => {
  const g = registered.find((r) => r.name === "queue_switchboard_git");
  assert.ok(gitSchemaBlock().keys.includes("then_send"));
  assert.match(g.cfg.description, /REPLACES BOTH the git link and the Send link/);
  assert.match(g.cfg.description, /the reply still ends with the prompt block/);
  assert.match(g.cfg.description, /Never chain the checkpoint right after a test/);
  assert.match(g.cfg.description, /Only on gitsync, and gitpush checkpoint or push; never gitcom, gitnewtree or a Finish/);
  assert.match(g.cfg.description, /git <id> done; prompt sent/);
});

test("sb3 B3: queue_switchboard_git is strict, keeps every key it took, and takes client, lane and main", () => {
  const { block, schema, keys } = gitSchemaBlock();
  // Every key Claude sent before B3, plus gitnewtree's client, lane and main (plumbing's switchboard.ts GIT_KEYS).
  assert.deepEqual(keys, ["all", "chat_url", "client", "command", "db", "finish", "include_unclaimed", "install", "lane", "main",
    "message", "mode", "no_prod_deploy", "paths", "project_code", "repo", "then_send"]);
  // Strict: an unknown key is refused by the SDK's parse, before the handler and so before any link.
  assert.match(block, /inputSchema: z\.object\(\{[\s\S]*\}\)\.strict\(\),/);
  assert.ok(!/passthrough/.test(schema));
  assert.match(schema, /lane: z\.enum\(\["Fast track", "Main", "Side road", "Country road"\]\)\.optional\(\)/);
  assert.match(schema, /main: z\.literal\(true\)\.optional\(\)/);
  // The handler's own key lists agree: gitnewtree keeps client and lane.
  const sw = readFileSync(join(TOOLS, "switchboard.ts"), "utf-8");
  assert.match(sw, /gitnewtree: \["command", "install", "repo", "client", "lane", "main"\]/);
  const q = registered.find((r) => r.name === "queue_switchboard_git");
  assert.match(q.cfg.description, /plus client and lane to register the project on the panel/);
});

test("sb3 B3: the four run page tools are registered, say approval is only on the page, and never take evidence", () => {
  for (const name of ["queue_switchboard_run_request", "correct_switchboard_run_request", "issue_switchboard_run_link",
                      "record_switchboard_code_review"]) {
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    assert.match(t.cfg.description, /Alex/);
    assert.match(t.cfg.description, /Tier [12]/);
  }
  const q = registered.find((r) => r.name === "queue_switchboard_run_request");
  assert.deepEqual(Object.keys(q.cfg.inputSchema), ["request"]);
  assert.match(q.cfg.description, /pre_check_request_id/);
  assert.match(q.cfg.description, /NEVER send evidence or a sample/);
  assert.match(q.cfg.description, /only Alex's Approve on that page approves anything/);
  // s28: the new request fields are named for the chat.
  assert.match(q.cfg.description, /failure_tolerance: \{rows, reason\}/);
  assert.match(q.cfg.description, /pretend \{scenario: "<name>"\}/);
  assert.match(q.cfg.description, /interrupted\.request_id, that request's id, on a check page only/);
  // 7b.1 s6: contract sections 1 to 5, 7's request fields and 8's undo rule, in the validator's limits.
  assert.match(q.cfg.description, /kind soql \{kind: soql, text, where\}.*at most 90,000 characters, with no SELECT, FROM, LIMIT, ORDER BY, OFFSET, GROUP BY, HAVING, FOR UPDATE, FOR VIEW, FOR REFERENCE, UPDATE TRACKING, UPDATE VIEWSTAT or WITH of its own/);
  assert.match(q.cfg.description, /1 to 10,000 Salesforce Ids \(15 or 18 characters, none twice\) inline, or \{kind: ids, text, ids_file: \{path, sha256, count\}\}/);
  assert.match(q.cfg.description, /The structured filter kind, selected_by\.sandbox_text and the "records" and "sandbox records" queries are gone/);
  assert.match(q.cfg.description, /one \{fields: \{Field: value\}\} \(1 to 100 fields.*null blanks the field\) or per_row \{file, columns, sha256\} \(columns Id first, then 1 to 99 fields/);
  assert.match(q.cfg.description, /\{mode: read_back\}.*\{mode: separate, query \(a SELECT of at most 20,000 characters\), reason \(1 to 300 characters\)\}/);
  assert.match(q.cfg.description, /\{setup\?, test_records, expect\}: setup 1 to 10 sandbox steps.*expect \{key_field, pick: \[values\], skip: \[values\]\}/);
  // s21b (contract 5, revision 22): test_records as a list, Q58, the refusals and manifest.setup.
  assert.match(q.cfg.description, /test_records a list \[\{object, soql\}\], one entry per object, no object twice, each soql a SELECT of Id FROM that object, the operation's object's entry also selecting expect\.key_field/);
  assert.match(q.cfg.description, /each key value once across pick and skip together/);
  assert.match(q.cfg.description, /Refused for now: set-up on a logic run, and set-up with keep_test_records\./);
  assert.match(q.cfg.description, /manifest\.setup \{layers: \[\[step numbers\], \.\.\.\]\}, each step once/);
  assert.match(q.cfg.description, /A single-string test_records is refused\./);
  assert.doesNotMatch(q.cfg.description, /test_records a SELECT that finds/);
  assert.match(q.cfg.description, /batch_size \{size, why\}: the batch scope, a whole number 1 to 200/);
  assert.match(q.cfg.description, /EVERY UNDO NAMES THE DATA OPERATION IT UNDOES \(section 8\): undo_of\.request_id/);
  assert.doesNotMatch(q.cfg.description, /50,000|joined by AND|labelled "sandbox records" when/);
  // s36b (O18, O24): keep_test_records, kept_test_records and the delete page; the quoted refusals are 259's, word
  // for word (read from the migration, so they can't drift apart).
  // (s40 added remove_temp_class to the list; asserted below.)
  assert.match(q.cfg.description, /keep_test_records true, only on a pre-check with a rehearsal sandbox org/);
  // 2.rp1 M2b (contract 5 revision 24, Q50, Q57): per object, the old shape refused, by_object, left after the stop.
  assert.match(q.cfg.description, /kept_test_records \{sandbox, objects: \[\{object, count\}\]\}, in clean-up order \(trigger-made children first, then set-up layers last first\)/);
  assert.match(q.cfg.description, /The old \{count, sandbox\} is refused\./);
  assert.match(q.cfg.description, /recorded only when it stopped at the rehearsal \(ok true, pass false, failed_check "rehearsal"; Q50\)/);
  assert.match(q.cfg.description, /counts\.by_object \[\{object, count\}\], checked by the database against the recorded sets/);
  // 2.rp1 s29b (contract 5 revision 25, hub m93): no rehearsal block on an insert, an upsert or an insert-only multi.
  assert.match(q.cfg.description, /an insert, an upsert, or a multi whose every step is one, carries no rehearsal block, on any page, and one sent is refused \("Leave rehearsal out: an insert or an upsert carries no rehearsal block\."; revision 25\)/);
  assert.match(q.cfg.description, /merge by object .*and delete children first across all of them \(an object after every object some run cleaned up before it, then by name, case ignored\)/);
  assert.match(q.cfg.description, /a delete is all or nothing/);
  assert.match(q.cfg.description, /"left after the stop", apart from records kept on purpose/);
  assert.match(q.cfg.description, /request\.kept_test_records/);
  assert.match(q.cfg.description, /test_data_of \{request_id, run_tag\}/);
  assert.match(q.cfg.description, /steps find_kept_test, type_count, delete_kept_test, confirm_gone/);
  // s37 (O29, O27): kind file, where it's allowed, no records query, and file_sha256 on the operation and each step.
  assert.match(q.cfg.description, /selected_by\.kind file\) selects only on an insert, upsert, update \(values\.per_row\) or multi/);
  assert.match(q.cfg.description, /operation\.file_sha256 is that file's SHA-256, 64 lower-case hex characters/);
  assert.match(q.cfg.description, /Each multi step that has its own file carries its own file_sha256/);
  // s37b (O30): a multi's files are on its steps, with match_field and label_plural; inserts only, for now.
  assert.match(q.cfg.description, /A multi has no file on the operation: each entry of operation.steps that has a file names its own file and file_sha256, and may carry match_field and label_plural/);
  assert.match(q.cfg.description, /at least one step has a file, and every step is an insert, for now/);
  // s38 (O25, O26): the delete's and undelete's own steps, reads and cannot_undo, as runContract has them.
  const rc = readFileSync(new URL("../../../src/switchboard/runs/runContract.js", import.meta.url), "utf8");
  for (const code of ["count_children", "check_blanked_links", "check_blocking_links", "login_can_delete", "check_in_bin", "check_parents_exist", "check_unique_unused"]) {
    assert.ok(q.cfg.description.includes(code), code);
    assert.ok(rc.includes(`'${code}'`), `runContract has ${code}`);
  }
  assert.match(q.cfg.description, /login_can_delete \(in place of login_can_change\)/);
  // s50 (6.pg2b): the module's order, s48d's dropped codes, and the manifests, as runContract has them.
  assert.match(q.cfg.description, /a delete's is count_listed or count_filter, login_can_delete \(in place of login_can_change\), list_automation, save_backup, count_children, check_blanked_links, check_blocking_links, create_test, rehearse_operation, then delete_test or keep_test, with no rehearse_undo/);
  assert.match(q.cfg.description, /check_in_bin, check_parents_exist and check_unique_unused are refused: the module no longer runs them/);
  assert.match(q.cfg.description, /EVERY REQUEST CARRIES THE MODULE'S MANIFEST: request\.manifest, the output of `sb manifest <request\.json>`/);
  assert.match(q.cfg.description, /A data operation also carries request\.rerun_manifest/);
  assert.match(q.cfg.description, /A pretend request may leave the manifest out, and each of the others/);
  assert.ok(rc.includes("export const MANIFEST_KEYS = ['version', 'orgs', 'identity_line', 'steps', 'reads', 'writes', 'counts', 'pc', 'alfred'];"));
  assert.ok(rc.includes("delete: ['count', 'login_can_delete', 'list_automation', 'save_backup', 'count_children', 'check_blanked_links', 'check_blocking_links',"));
  assert.match(q.cfg.description, /\{knock_on_counts: \{children, links_blanked, links_blocking\}/);
  // s51 (6.pg2c): no undelete and no days_left; undo_until is for a restore by hand.
  assert.doesNotMatch(q.cfg.description, /days_left|an undelete's deletes again/);
  assert.match(q.cfg.description, /undo_until, an ISO date and time with its zone: until when the recycle bin keeps them, for a restore by hand/);
  const rc51 = readFileSync(new URL("../../../src/switchboard/runs/runContract.js", import.meta.url), "utf8");
  for (const quoted of ["An undelete is no longer offered: a restore is done by hand in the Salesforce Recycle Bin, and the delete's full backup is on your PC.", "A delete has no undo run: "]) {
    assert.ok(q.cfg.description.includes(quoted), quoted);
    assert.ok(rc51.includes(quoted), `runContract says: ${quoted}`);
  }
  assert.match(q.cfg.description, /a delete's undo is level backup_only/);
  // s49 (6.pg2a, Q6): an upsert's pre-check reads blank_fields.
  assert.match(q.cfg.description, /on an upsert \{blank_fields: \{field: n\}\}, each field an API name and n, 1 or more/);
  assert.match(q.cfg.description, /undo\.cannot_undo is a list of sentences in diagnosis's words/);
  assert.match(q.cfg.description, /a delete needs at least one/);
  // s39: O28, O30's rest, O6, O7, the undo page by kind, no count_listed on an undelete, and no empty cannot_undo.
  assert.match(q.cfg.description, /An insert's pre-check, data operation and correction name operation\.match_field/);
  assert.match(q.cfg.description, /so does each multi insert step with a file/);
  assert.match(q.cfg.description, /every step is an insert, for now, whether selected by ids or by file/);
  assert.match(q.cfg.description, /refs, its reference columns "<Field>@<step>" \(e\.g\. AccountId@1\), each naming an earlier step by its number/);
  assert.match(q.cfg.description, /pause_before: true, and its write_step then carries it too/);
  assert.match(q.cfg.description, /an insert's deletes what the run created, by the Ids it saved/);
  assert.match(q.cfg.description, /counts\.update and counts\.create, each an upper bound beside counts\.undo_up_to/);
  assert.match(q.cfg.description, /A run across several objects has no undo page/);
  assert.match(q.cfg.description, /never an empty list/);
  // s40 (O31 to O40): the logic run and the removal page, in the agreed names.
  assert.match(q.cfg.description, /page \(precheck, dataop, undo, check, delete_test_data or remove_temp_code\)/);
  assert.match(q.cfg.description, /writes: \[\{object, operation, fields\}\], class: \{name, test_class, files: \[repo paths\], commit, input\}/);
  assert.match(q.cfg.description, /1 to 20 entries, each object and operation once, fields 1 to 100 API names \(none on a delete\)/);
  assert.match(q.cfg.description, /It selects by soql or ids, never a file\. Diagnosis chooses class\.input, at any count/);
  assert.match(q.cfg.description, /code_review \{review_id, commit\}, the review of class\.commit/);
  assert.match(q.cfg.description, /temp_code \{delete_after, from: client or request, reason \(needed when from is request\), removal_test\}/);
  assert.match(q.cfg.description, /level backup_only with at least one cannot_undo sentence, and it has no undo page/);
  assert.match(q.cfg.description, /confirm_reviewed_code, type_count, then count_search \(search\) or upload_ids \(ids\), write/);
  assert.match(q.cfg.description, /\{check: tests, org: sandbox, count, commit: operation\.class\.commit\}/);
  assert.match(q.cfg.description, /class_kept \{name, why\} beside write/);
  // s40b: data runs' removal shape, delete_id_file, id_file, and the field edit.
  assert.match(q.cfg.description, /remove_temp_code: one production org \(role target\); operation \{kind: remove_class, object, object_label, class: \{name, test_class, files, commit\}\}; removal_of \{request_id, run_tag\}/);
  assert.match(q.cfg.description, /with only the Id file left find_kept_class, type_count, delete_id_file, confirm_gone, save_results and no temp_code/);
  assert.match(q.cfg.description, /then delete_id_file \(ids input only: the Id file is a ContentVersion/);
  assert.match(q.cfg.description, /id_file: deleted, left or none/);
  // s41d: data runs' points, the tests check only where run, and a refused report's outcome.
  assert.match(q.cfg.description, /id_file none on ids input only when it stopped before upload_ids \(ok true, pass false, no job\), kept as none \(262\); read still_left for what is left/);
  // s42b: the already-gone removal.
  // s43b (263): already_gone, and the Id file by its exact name.
  assert.match(q.cfg.description, /write\.remove \{removed: \[names\], already_gone\?: \[names\], test_count, id_file\}: removed is what it removed; already_gone what find_kept_class found already gone \(left out when empty, never in both\)/);
  assert.match(q.cfg.description, /the Id file by its exact name dataop-ids:<Class>:<the logic run's tag>, id_file deleted or left when the run tried to delete it, none with its name in already_gone when it was found gone, none on a page with no delete_id_file\. Optional allows/);
  // s43b (w33): the rehearsal carries the class's commit.
  assert.match(q.cfg.description, /its run reports the rehearsal as \{check: rehearsal, org: sandbox, commit: operation\.class\.commit\} \(a missing or other commit is refused at the pre-check\), and the sandbox tests as the check \{check: tests, org: sandbox, count, commit: operation\.class\.commit\} \(the same\)/);
  assert.match(q.cfg.description, /on a logic run also class_kept and \(ids input\) id_file left, so still_left assumes both are left until the removal page confirms/);
  assert.match(q.cfg.description, /steps by the logic run's outcome still_left \{class, id_file\}/);
  assert.match(q.cfg.description, /delete_id_file left out when no Id file is left: its write\.id_file deleted or none, search input, or a removal page deleted it/);
  assert.match(q.cfg.description, /only when its steps include run_sandbox_tests \(a records_filter correction runs none, reports none, and keeps the tests it has\)/);
  assert.match(q.cfg.description, /A write report the runner refuses keeps only \{report_refused: why\} as its outcome, and on a logic run/);
  assert.match(q.cfg.description, /write\.remove \{removed: \[names\], already_gone\?: \[names\], test_count, id_file\}/);
  assert.match(q.cfg.description, /a value, file, records or field edit is refused \(changing the fields changes the class: a code correction\)/);
  assert.doesNotMatch(q.cfg.description, /remove_temp_class|class_of|quick_deploy_removal/);
  for (const code of ["validate_class", "deploy_class", "upload_ids", "remove_class", "delete_id_file", "find_kept_class", "validate_removal", "rehearse_remove", "check_predicted"]) {
    // s50: the removal page's codes are REMOVE_CLASS_STEPS' strings; the rest are STEPS keys.
    assert.ok(rc.includes(`  ${code}: {`) || rc.includes(`'${code}'`), code);
  }
  // The reference column's shape is runContract's, which is data runs' chain.mjs LINK.
  assert.ok(rc.includes("export const REF_COLUMN = /^([A-Za-z][A-Za-z0-9_]*)@([1-9][0-9]?)$/;"));
  const m259 = readFileSync(new URL("../../migrations/259_slice2b.sql", import.meta.url), "utf8");
  const cr = registered.find((r) => r.name === "correct_switchboard_run_request").cfg.description;
  assert.match(cr, /A file edit changes operation\.file only, for now: the database refuses a changed operation\.file_sha256/);
  // s50 (spec 17.28.2): the correction's manifests, and the refusal that carries the requests to build them from.
  assert.match(cr, /on a correction page base_manifest too, the manifest of the page it returns to/);
  assert.match(cr, /run `sb manifest request\.json --base base\.json` and call again with what it prints/);
  assert.match(q.cfg.description, /`sb manifest` on the data operation prints both/);
  // s50b (data runs' question a): the rehearsal sandbox on a data operation, and no rerun once written.
  assert.match(q.cfg.description, /a data operation names its pre-check's rehearsal sandbox in orgs \(role rehearsal, org_type sandbox\), the same alias/);
  assert.match(q.cfg.description, /Once a data operation has written, the module refuses its rerun, and the page offers none/);
  // 259's file edit sets aside operation.file and nothing else, so the sentence above is true until a migration says otherwise.
  assert.ok(m259.includes("v_n := v_n #- '{operation,file}'; v_o := v_o #- '{operation,file}';") && !m259.includes("file_sha256"));
  for (const [desc, quoted] of [[q.cfg.description, "a pre-check that keeps its TEST records lists keep_test, not delete_test."],
    [q.cfg.description, "a delete page runs on one sandbox only: one org, org_type sandbox, role target."],
    [q.cfg.description, "the pre-check has no kept TEST records left to delete."], [cr, "queue a new delete page instead"]]) {
    assert.ok(desc.includes(quoted), quoted);
    assert.ok(m259.includes(quoted), `259 says: ${quoted}`);
  }
  assert.deepEqual(Object.keys(registered.find((r) => r.name === "correct_switchboard_run_request").cfg.inputSchema).sort(),
    ["changed", "edit_kind", "request", "request_id"]);
  assert.deepEqual(Object.keys(registered.find((r) => r.name === "issue_switchboard_run_link").cfg.inputSchema).sort(), ["request_id", "resend", "review_id"]);
  // 2.rp1 (contract revision 19): Claude offers a resend link after a stop before the write; the count is typed there.
  const il2 = registered.find((r) => r.name === "issue_switchboard_run_link").cfg.description;
  assert.match(il2, /Resend link \(resend true\): after a data operation's run stopped before its write with a fresh count/);
  assert.match(il2, /the stopped run's own page takes no count, and a count sent there is refused/);
  const rv = registered.find((r) => r.name === "record_switchboard_code_review");
  assert.deepEqual(Object.keys(rv.cfg.inputSchema).sort(), ["request_id", "review"]);
  assert.match(rv.cfg.description, /never send status, acks or answers/);
  // Hub m80: the chat posts `review <id> recorded` alone, so the helper sends the diff.
  assert.match(rv.cfg.description, /post one line alone in the chat, exactly: review <review_id in lower case> recorded \(no full stop\)/);
  // s13 (item 5): repo is required; (item 3): still_left counts Check results, never "may name what it removed".
  assert.match(rv.cfg.description, /repo \(required: the client repo's absolute folder the desktop helper diffs in, 1 to 240 characters\)/);
  const qr = registered.find((r) => r.name === "queue_switchboard_run_request");
  assert.match(qr.cfg.description, /the runner recomputes outcome\.still_left once Check results finishes, so still_left counts it too/);
  assert.doesNotMatch(qr.cfg.description, /may name what Check results already removed/);
});

test("dataop_link-k7d: queue_switchboard_sf_dataquery takes sb's arguments, says only the click runs it and where counts are", () => {
  const q = registered.find((r) => r.name === "queue_switchboard_sf_dataquery");
  assert.deepEqual(Object.keys(q.cfg.inputSchema).sort(),
    ["alias", "chat_url", "org_type", "project_code", "queries", "repo", "request_sha256", "run", "run_tag"]);
  // dataquery_fixes-v3n: org_type is required, exactly sandbox or production; the banner follows it. zod is stubbed,
  // so read the registration source.
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  const block = src.split(`server.registerTool(\n    "queue_switchboard_sf_dataquery",`)[1].split("server.registerTool(")[0];
  const line = block.split("\n").find((l) => l.trim().startsWith("org_type:"));
  assert.ok(line);
  assert.match(line, /z\.enum\(\["sandbox", "production"\]\)/);
  assert.ok(!line.includes(".optional()"));
  assert.match(line, /As sb printed it: the org's type/);
  assert.match(q.cfg.description, /a PRODUCTION or SANDBOX banner from org_type/);
  assert.doesNotMatch(q.cfg.description, /shows the PRODUCTION banner/);
  assert.match(q.cfg.description, /ONLY ALEX'S CLICK ON APPROVE RUNS THEM/);
  assert.match(q.cfg.description, /THE ARGUMENTS COME FROM SB/);
  assert.match(q.cfg.description, /manifest, before, undo/);
  assert.match(q.cfg.description, /run\.result\.query_counts/);
  assert.match(q.cfg.description, /Tier 2\.$/);
});

test("7b.1 C3: the old data run link tools are gone; issue_switchboard_link still refuses those kinds and says where to go", async () => {
  const RETIRED = "The old data run links (sf_dataop, sf_datawrite) are retired: queue a data run with " +
    "queue_switchboard_run_request (the pre-check, then its data operation on the same request; the runner runs it as an " +
    "sf_run) and give Alex its /run/ page with issue_switchboard_run_link.";
  // The tool modules are stubbed here, so the sentence is checked against switchboard.ts's source; the refusal itself is
  // tested in switchboard.test.mjs.
  const tools = readFileSync(join(TOOLS, "switchboard.ts"), "utf-8");
  const constant = tools.split("export const DATA_RUN_LINKS_RETIRED = ")[1].split(";\n")[0];
  assert.equal(constant.split(/"\s*\+\s*"/).join("").replace(/^"|"$/g, ""), RETIRED);
  for (const name of ["queue_switchboard_sf_dataop", "queue_switchboard_sf_datawrite"]) {
    assert.ok(!registered.some((r) => r.name === name), `${name} is no longer registered`);
  }
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  assert.doesNotMatch(src, /queueSwitchboardSfDataopTool|queueSwitchboardSfDatawriteTool/);
  // The pointer names tools that are registered.
  for (const name of ["queue_switchboard_run_request", "issue_switchboard_run_link", "get_switchboard_run", "get_switchboard_sf_result"]) {
    assert.ok(registered.some((r) => r.name === name), `${name} is registered`);
  }
  const il = registered.find((r) => r.name === "issue_switchboard_link");
  assert.ok(il.cfg.description.includes("An sf_dataop or sf_datawrite action is refused whatever the fingerprint: those links are retired; a data run goes through queue_switchboard_run_request and issue_switchboard_run_link."));
});

test("7b.1 s11: the Salesforce read tools take SELECT queries, ask the least, rows once, never to a CLI", () => {
  const q = registered.find((r) => r.name === "queue_switchboard_sf_read");
  assert.deepEqual(Object.keys(q.cfg.inputSchema).sort(), ["alias", "chat_url", "production", "queries"]);
  assert.match(q.cfg.description, /ASK THE LEAST THAT ANSWERS THE QUESTION: a COUNT\(\)/);
  // s15 (contract section 9): Salesforce's limit, encoded; the plain 20,000 rule is gone.
  assert.match(q.cfg.description, /each \{label, soql\}, label 1 to 60 printable characters and unique, soql one SELECT of at most 15,000 characters once encoded for the address \(encodeURIComponent.*\), Salesforce's REST query limit \(contract section 9\), checked here before Alex approves/);
  assert.doesNotMatch(q.cfg.description, /20,000/);
  assert.match(q.cfg.description, /The whole read is at most 100,000 characters/);
  assert.match(q.cfg.description, /Counts only, or Returns record values/);
  assert.match(q.cfg.description, /the kill switch \(sf_reads_enabled\), a budget of 20 reads per 10 minutes and 200 a day/);
  assert.match(q.cfg.description, /at most 1,000 rows per query/);
  assert.match(q.cfg.description, /sf <action id> done: N of M queries/);
  assert.doesNotMatch(q.cfg.description, /Never SOQL|PRODUCTION FULL DATA|level|group_by|filters/);
  assert.match(q.cfg.description, /NEVER pass rows to a CLI prompt/);
  const g = registered.find((r) => r.name === "get_switchboard_sf_result");
  assert.deepEqual(Object.keys(g.cfg.inputSchema), ["action_id"]);
  assert.match(g.cfg.description, /ROWS COME BACK ONCE AND ARE DELETED/);
  assert.match(g.cfg.description, /every query's result at once/);
  assert.doesNotMatch(g.cfg.description, /stamp|production_full_data|PRODUCTION FULL DATA/);
  assert.match(g.cfg.description, /don't repeat raw rows, and never put them in a CLI prompt/);
});

test("switchboard s86h: no project code at setup or for a check; from_sandbox asks for the folder", () => {
  const sf = registered.find((r) => r.name === "queue_switchboard_sf_check");
  assert.ok(sf.cfg.inputSchema.project_code.isOptional());
  assert.match(sf.cfg.description, /finds the client's repo from the alias/);
  const sb = registered.find((r) => r.name === "queue_switchboard_sb_setup");
  assert.equal(sb.cfg.inputSchema.project_code, undefined);
  assert.ok(sb.cfg.inputSchema.folder.isOptional());
  assert.match(sb.cfg.description, /ASK ALEX for it/);
  assert.match(sb.cfg.description, /C:\\Users\\Alex\\projects\\<client>/);
  assert.match(sb.cfg.description, /C:\\Users\\Alex\\projects\\actblue\\<nonprofit>/);
  assert.match(sb.cfg.description, /leave project out at setup/);
});

test("update_platform_run accepts the outcome fields", () => {
  // Their absence from the input schema stripped them silently, before the
  // handler that validates them ever saw them.
  const t = registered.find((r) => r.name === "update_platform_run");
  const keys = Object.keys(t.cfg.inputSchema ?? {});
  for (const k of ["id", "status", "notified_at", "covered_from",
                   "covered_to", "details", "error_message"]) {
    assert.ok(keys.includes(k), `update_platform_run input schema is missing ${k}`);
  }
});

test("the DJ tool surface is registered", () => {
  for (const name of ["record_dj_plays", "get_dj_plays",
                      "get_dj_managed_playlists", "create_platform_schedule",
                      "get_dj_artists", "upsert_dj_artist",
                      "get_dj_concerts", "update_dj_concert",
                      "record_dj_feedback", "record_dj_artist_tag", "get_dj_artist_tags",
                      "record_dj_album", "get_dj_albums"]) {
    assert.ok(registered.some((r) => r.name === name), `${name} not registered`);
  }
});

test("get_dj_jazz_activity is REMOVED, not renamed — one artist definition", () => {
  // 🛑 SECTION 3 IS `get_dj_plays mode=artists tag=jazz`, THE SAME FUNCTION AS
  // SECTION 4 WITH A FILTER. Two overlapping definitions produced §14.19:
  // `in_playlist` and `in_any_playlist` reading opposite ways for Wes
  // Montgomery, in one report, both correct.
  //
  // ⚠️ THIS ASSERTS ABSENCE ON PURPOSE. Re-registering it as a thin wrapper
  // would restore a second NAME for one idea, and the next reader would have to
  // discover they are the same. A removed tool fails loudly at the call site.
  assert.ok(
    !registered.some((r) => r.name === "get_dj_jazz_activity"),
    "get_dj_jazz_activity is back — Section 3 must stay a filter on the rollup",
  );
});

test("dry_run_dj_plays is deliberately NOT an MCP tool", () => {
  // It exists only behind POST /mcp/import-takeout, where the batch is read
  // from disk and never passes through a model's context. Registering it would
  // add a manifest entry with no caller - and every manifest change costs a
  // connector reconnect. This assertion pins the intent: if someone registers
  // it later, that should be a decision, not a drive-by.
  assert.ok(!registered.some((r) => r.name === "dry_run_dj_plays"),
    "dry_run_dj_plays is now registered as an MCP tool - was that deliberate?");
});

test("dry_run_dj_playlist is deliberately NOT an MCP tool either", () => {
  // Same argument, one phase later: it exists only behind
  // POST /mcp/import-playlist?mode=dry_run, where the payload comes off a
  // YouTube read and never enters a model's context. Registering it would cost
  // a connector reconnect to add a tool with no caller.
  assert.ok(!registered.some((r) => r.name === "dry_run_dj_playlist"),
    "dry_run_dj_playlist is now registered as an MCP tool - was that deliberate?");
});

test("the tool count is 72 after the job-search tools", () => {
  // The number quoted at every reconnect. 36 through step 0 and step 1, which
  // added an endpoint and a non-registered tool on purpose. Step 2 adds three:
  // get_dj_concerts, update_dj_concert, record_dj_feedback - batched into ONE
  // deploy because each manifest change costs a reconnect and a fresh
  // conversation, and three separate deploys would spend three to save none.
  //
  // 2026-09-02, NET +1 AND IT IS THREE CHANGES: get_dj_jazz_activity REMOVED
  // (Section 3 became get_dj_plays mode=artists tag=jazz — one artist-level
  // definition, §14.19), record_dj_artist_tag and get_dj_artist_tags ADDED.
  // ⚠️ A NET COUNT HIDES A REMOVAL, which is why the three are named here: a
  // future reader seeing 40 -> 41 would otherwise assume one tool arrived.
  //
  // 2026-09-08, +2 for the Jazz thread: get_dj_albums (coverage as a fraction)
  // and record_dj_album (the memory — the canon is knowledge the model holds,
  // so a suggestion that is not written is a suggestion a later session repeats).
  //
  // 2026-09-11, +11 for Ken, all additions: get_ken_quiz_batch,
  // record_ken_attempts, create_ken_area, create_ken_item, get_ken_areas,
  // get_ken_items, get_ken_lyric_fragments, get_ken_misconceptions,
  // create_ken_misconception, update_ken_misconception, propose_ken_fact_update.
  //
  // 2026-09-11, +1: update_ken_area, so an area created in conversation can be
  // linked to its Alfred seed via source_ref.
  //
  // 2026-09-16, +2 that landed without updating this count (it read 57 against
  // 55 until practice plans M3): get_sam_passes (session playback metrics) and
  // get_sam_song_scores (analyzer port M5).
  //
  // 2026-09-16, +9 for SAM practice plans M3, all additions:
  // get_sam_practice_plan, get_sam_practice_plans, get_sam_plan_progress,
  // get_sam_goals, create_sam_practice_plan, update_sam_plan_review_note,
  // update_sam_song_goal, create_sam_goal, update_sam_goal.
  //
  // 2026-09-17, +1: create_sam_snippet, so a plan can use snippets the app has
  // not made yet.
  //
  // 2026-09-18, +1: get_sam_measure_stats — per-measure telemetry.
  //
  // 2026-09-22, +4 for job search, all additions, ONE deploy:
  // get_job_applications, create_job_application, update_job_application,
  // get_job_application_sources. Batched for the usual reason — each manifest
  // change costs a connector reconnect, so four deploys would spend four to
  // save none.
  //
  // 2026-09-23, +3 for the clipboard, all additions, ONE deploy (mcp v111):
  // get_recent_clips (tier 1), get_clip_slices (tier 1), archive_inbox_item
  // (tier 2). This count was left at 72 by that commit and the test has been
  // failing ever since — which is the thing this assertion exists to prevent,
  // so the count is now asserted against a NAMED list rather than a bare
  // number. A silent +1 reaches the manifest; an unnamed one now cannot.
  const EXPECTED_ADDED_2026_09_23 = ["get_recent_clips", "get_clip_slices", "archive_inbox_item"];
  // 2026-09-30, +3 for standalone reminders, all additions, ONE deploy.
  const EXPECTED_ADDED_2026_09_30 = ["create_reminder", "get_reminders", "update_reminder"];
  // 2026-10-07, +8 for Warren Buffet Phase 1, all additions, ONE deploy.
  const EXPECTED_ADDED_2026_10_07 = ["get_wb_accounts", "get_wb_balance_history", "get_wb_net_worth",
    "get_wb_transactions", "get_wb_holdings", "update_wb_account", "create_wb_manual_account", "record_wb_balance"];
  // 2026-10-07, +8 for Drive Mix, all additions, ONE deploy.
  const EXPECTED_ADDED_DRIVE_MIX = ["get_drive_mix_songs", "create_drive_mix_songs", "update_drive_mix_songs",
    "update_drive_mix_artist", "get_drive_mix_pick", "get_drive_mix_simulation", "create_drive_mix_serving",
    "create_drive_mix_sweep"];
  // 2026-10-09, +1 for Drive Mix thumbs.
  const EXPECTED_ADDED_2026_10_09 = ["update_drive_mix_thumbs"];
  // 2026-10-09, +17 for Warren Buffet Phase 2, all additions, ONE deploy.
  const EXPECTED_ADDED_WB_P2 = ["get_wb_review_queue", "get_wb_tags", "create_wb_tag", "update_wb_tag",
    "get_wb_merchants", "upsert_wb_merchant", "get_wb_rules", "create_wb_rule", "update_wb_rule",
    "get_wb_rule_preview", "create_wb_rule_from_transaction", "tag_wb_transactions", "set_wb_transaction_kind",
    "split_wb_transaction", "mark_wb_reviewed", "reprocess_wb_transactions", "get_wb_spending", "get_wb_cash_flow"];
  // 2026-10-12, +3 for Warren Buffet subscriptions (Step 7c).
  const EXPECTED_ADDED_WB_SUBS = ["get_wb_subscriptions", "upsert_wb_subscription", "record_wb_subscription_price"];
  // 2026-10-12, +1 for Restructure P3: get_apps (enrichment chooses inbox.source_app).
  const EXPECTED_ADDED_P3 = ["get_apps"];
  // 2026-10-13, +1 for Warren Buffet Step 8a: link or unlink charges by hand.
  const EXPECTED_ADDED_WB_8A = ["set_wb_transaction_subscription"];
  // 2026-10-13, +2 for Warren Buffet Step 10: rule health and bulk create.
  const EXPECTED_ADDED_WB_10 = ["get_wb_rule_health", "bulk_create_wb_taxonomy", "acknowledge_wb_rule_health"];
  // 2026-10-19, +13 for Warren Buffet Phase 3 Step 6: projects, planned items, matches, settings, free cash.
  const EXPECTED_ADDED_WB_PHASE3 = ["get_wb_projects", "get_wb_planned_items", "get_wb_planned_matches",
    "get_wb_settings", "get_wb_free_cash", "get_wb_true_cost", "get_wb_cash_projection", "upsert_wb_project",
    "upsert_wb_planned_item", "create_wb_planned_match", "update_wb_planned_match", "set_wb_transaction_project",
    "update_wb_settings"];
  // 2026-10-19, +4 for Warren Buffet Phase 3 Step 8b: planning in claude.ai.
  const EXPECTED_ADDED_WB_8B = ["get_wb_project_summary", "get_wb_missed_dates", "mark_wb_missed_dates_not_needed",
    "unconfirm_wb_planned_match"];
  // 2026-10-23, +1 for Warren Buffet Phase 3 Step 9c: the money to-do list.
  const EXPECTED_ADDED_WB_9C = ["get_wb_action_items"];
  // 2026-10-23, +1 for Restructure P5 Step 16: groups (menus, projects, series).
  const EXPECTED_ADDED_P5 = ["get_groups"];
  // 2026-10-23, +1 for MCP read access S4: one read tool for every visible table.
  const EXPECTED_ADDED_READ = ["get_records"];
  // Overwatch Step 13, +6.
  const EXPECTED_ADDED_OVERWATCH_13 = ["get_activity", "log_activity", "get_project_plans", "update_project_plan",
    "get_project_links", "create_project_link"];
  // Overwatch Step 14, +14.
  const EXPECTED_ADDED_OVERWATCH_14 = ["get_overwatch_plan", "create_overwatch_plan", "update_overwatch_checks",
    "get_overwatch_watch", "create_overwatch_watch", "update_overwatch_watch", "get_overwatch_notes",
    "create_overwatch_note", "get_claim_blocks", "update_app_profile", "record_seen_releases", "log_friction",
    "get_friction", "update_friction"];
  // Overwatch Step 22, +2.
  const EXPECTED_ADDED_OVERWATCH_22 = ["record_project_estimate", "get_project_estimates"];
  // Overwatch Step 46, +4.
  const EXPECTED_ADDED_OVERWATCH_46 = ["get_platform_inventory", "get_open_work", "get_finish_summaries",
    "mark_finish_summaries_reviewed"];
  const EXPECTED_ADDED_OVERWATCH_54 = ["get_portfolios", "upsert_portfolio", "get_portfolio_plan", "create_portfolio_plan",
    "update_portfolio_slice"];
  // Arnold V1 Step 5, +6.
  const EXPECTED_ADDED_ARNOLD_5 = ["get_arnold_plan", "create_arnold_plan", "get_arnold_progress", "send_alfred_push",
    "log_claude_notification", "get_claude_notifications"];
  // Arnold V1 Step 8, +2.
  const EXPECTED_ADDED_ARNOLD_8 = ["get_claude_notification_settings", "update_claude_notification_settings"];
  // Switchboard 2.5, +2.
  const EXPECTED_ADDED_SWITCHBOARD_25 = ["get_switchboard_run", "issue_switchboard_link", "get_sql_read"];
  // Switchboard s84d, +1.
  const EXPECTED_ADDED_SWITCHBOARD_84 = ["queue_switchboard_git"];
  // Switchboard s86d, +2.
  const EXPECTED_ADDED_SWITCHBOARD_86 = ["queue_switchboard_sf_check", "queue_switchboard_sb_setup"];
  // Notification routing steps 3 and 4, +5; step 7, +1; step 10j, +2 (delivery overrides).
  const EXPECTED_ADDED_NOTIFICATION_ROUTING = ["raise_signal", "get_signals", "get_dispatch_plan", "deliver_signals",
    "get_delivery_rules", "resolve_signal", "add_delivery_override", "end_delivery_override", "update_signal"];
  // Switchboard s87e, +1.
  const EXPECTED_ADDED_SWITCHBOARD_87 = ["get_claim_state"];
  // Switchboard s89e, +2 (Salesforce reads).
  const EXPECTED_ADDED_SWITCHBOARD_89 = ["queue_switchboard_sf_read", "get_switchboard_sf_result"];
  // Homer s15, +11 (the read tools).
  const EXPECTED_ADDED_HOMER_15 = ["get_homer_plan", "get_homer_readers", "get_homer_devices", "get_homer_books",
    "search_homer_books", "get_homer_series", "get_homer_reads", "get_homer_taste_profiles", "get_homer_genres",
    "get_homer_queue", "get_homer_quiet_series"];
  // Homer s15b, +12 (the write tools).
  const EXPECTED_ADDED_HOMER_15B = ["create_homer_plan", "create_homer_never", "update_homer_verdict", "create_homer_book",
    "create_homer_read", "update_homer_read", "update_homer_device", "update_homer_series", "update_homer_taste_profile",
    "update_homer_genre", "create_homer_queue_items", "update_homer_queue_item"];
  // Job health s8, +1.
  const EXPECTED_ADDED_JOB_HEALTH_8 = ["get_job_health"];
  // dataop_link-k7d A1, +1 (production exports and counts by link).
  const EXPECTED_ADDED_DATAQUERY_A1 = ["queue_switchboard_sf_dataquery"];
  // 7b.1 C3: queue_switchboard_sf_dataop (dataops_alfred-d4x A1) and queue_switchboard_sf_datawrite (dataop_write-j5w A2) removed.
  for (const name of [...EXPECTED_ADDED_DATAQUERY_A1, ...EXPECTED_ADDED_JOB_HEALTH_8,...EXPECTED_ADDED_2026_09_23, ...EXPECTED_ADDED_2026_09_30, ...EXPECTED_ADDED_2026_10_07,
                      ...EXPECTED_ADDED_DRIVE_MIX, ...EXPECTED_ADDED_2026_10_09, ...EXPECTED_ADDED_WB_P2,
                      ...EXPECTED_ADDED_WB_SUBS, ...EXPECTED_ADDED_P3, ...EXPECTED_ADDED_WB_8A, ...EXPECTED_ADDED_WB_10,
                      ...EXPECTED_ADDED_WB_PHASE3, ...EXPECTED_ADDED_WB_8B, ...EXPECTED_ADDED_WB_9C, ...EXPECTED_ADDED_P5,
                      ...EXPECTED_ADDED_READ, ...EXPECTED_ADDED_OVERWATCH_13, ...EXPECTED_ADDED_OVERWATCH_14,
                      ...EXPECTED_ADDED_OVERWATCH_22, ...EXPECTED_ADDED_OVERWATCH_46, ...EXPECTED_ADDED_OVERWATCH_54,
                      ...EXPECTED_ADDED_ARNOLD_5, ...EXPECTED_ADDED_ARNOLD_8, ...EXPECTED_ADDED_SWITCHBOARD_25,
                      ...EXPECTED_ADDED_SWITCHBOARD_84, ...EXPECTED_ADDED_SWITCHBOARD_86, ...EXPECTED_ADDED_NOTIFICATION_ROUTING,
                      ...EXPECTED_ADDED_HOMER_15, ...EXPECTED_ADDED_HOMER_15B, ...EXPECTED_ADDED_SWITCHBOARD_87,
                      ...EXPECTED_ADDED_SWITCHBOARD_89]) {
    assert.ok(registered.some((r) => r.name === name), `${name} is not registered`);
  }
  const orderItems = registered.find((r) => r.name === "get_wb_order_items");
  assert.ok(orderItems, "missing get_wb_order_items");
  assert.match(orderItems.cfg.description, /Refunds are included where they could be tied to an item/);
  for (const name of ["set_wb_order_item_tags", "split_wb_order_charges"]) {
    assert.ok(registered.some((r) => r.name === name), `${name} is not registered`);
  }
  assert.ok(registered.some((r) => r.name === "get_overwatch_nightly_counts"), "get_overwatch_nightly_counts is not registered");
  // 2026-11-02, +1 for Warren Buffet Phase 4 Step 8b: Amazon and Whole Foods items. +2 for Step 8f: item tags and splits.
  // +1 for nightly counts. 2026-11-03, +1 for the Warren Buffet money chat: record_wb_subscription_review.
  // +5 for notification routing (signals, dispatcher, delivery rules). 2026-11-04, +1: resolve_signal.
  // 2026-11-05, +1: queue_switchboard_git. +2: add_delivery_override, end_delivery_override. 2026-11-06, +1: update_signal.
  // 2026-11-08, +2: queue_switchboard_sf_check, queue_switchboard_sb_setup. 2026-11-10, +11: Homer's read tools; +12: its writes.
  // 2026-11-11, +1: get_claim_state. +2: queue_switchboard_sf_read, get_switchboard_sf_result.
  // 2026-11-17, +1: get_job_health (job_health-t4m s8). 2026-11-18, +1: queue_switchboard_sf_dataop (dataops_alfred-d4x A1).
  // 2026-11-19, +1: queue_switchboard_sf_dataquery (dataop_link-k7d A1). +1: queue_switchboard_sf_datawrite (dataop_write-j5w A2).
  assert.ok(registered.some((r) => r.name === "record_wb_subscription_review"), "record_wb_subscription_review is not registered");
  // 2026-11-24, +4: the Switchboard 3 run page tools (sb3_pages-h6v B3).
  // 7b.1 C3, -2: queue_switchboard_sf_dataop and queue_switchboard_sf_datawrite.
  assert.equal(registered.length, 232,
    `expected 232 registered tools, found ${registered.length}: ` +
    registered.map((r) => r.name).join(", "));
});

test("the job-search surface is registered, and its schemas match its handlers", () => {
  // Same check the Ken and SAM blocks run, for the same reason: a param a
  // handler honors but the schema does not advertise is invisible to every
  // future session, and one advertised but never read is a lie to the caller.
  // The handler is the source of truth, so this reads job-applications.ts
  // itself — one block per defineTool call, every `args.<key>` inside it.
  const src = readFileSync(join(TOOLS, "job-applications.ts"), "utf-8");
  const blocks = src.split("defineTool({").slice(1);
  assert.equal(blocks.length, 4,
    `expected 4 job tools in job-applications.ts, found ${blocks.length}`);
  for (const b of blocks) {
    const name = /name:\s*"([^"]+)"/.exec(b)[1];
    const tier = Number(/tier:\s*(\d)/.exec(b)[1]);
    const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    if (tier === 3) read.add("confirmed");
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    const advertised = Object.keys(t.cfg.inputSchema ?? {}).sort();
    // A readTable tool reads the shared options through platform-read.ts, which validates them.
    if (b.includes("readTable(")) for (const k of SHARED_READ_OPTIONS) if (advertised.includes(k)) read.add(k);
    assert.deepEqual(advertised, [...read].sort(),
      `${name}: schema advertises [${advertised}] but the handler reads [${[...read].sort()}]`);
  }
});

test("Restructure P3: get_apps and archive_inbox_item schemas match their handlers", () => {
  for (const [file, name] of [["apps.ts", "get_apps"], ["clipboard.ts", "archive_inbox_item"], ["groups.ts", "get_groups"]]) {
    const src = readFileSync(join(TOOLS, file), "utf-8");
    const block = src.split("defineTool({").slice(1).find((b) => b.includes(`name: "${name}"`));
    assert.ok(block, `${name} not found in ${file}`);
    const read = new Set([...block.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    // A readTable tool reads the shared options through platform-read.ts, not args.<key>.
    if (block.includes("readTable(")) {
      for (const k of SHARED_READ_OPTIONS) if (k in (t.cfg.inputSchema ?? {})) read.add(k);
    }
    assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...read].sort(), name);
  }
});

test("Notification routing: signal tools and started_by schemas match their handlers, at tier 1 (update_signal 2)", () => {
  const blocks = [];
  for (const b of readFileSync(join(TOOLS, "signals.ts"), "utf-8").split("defineTool({").slice(1)) blocks.push(b);
  for (const [file, name] of [["alfred-push.ts", "send_alfred_push"], ["claude-notifications.ts", "log_claude_notification"]]) {
    blocks.push(readFileSync(join(TOOLS, file), "utf-8").split("defineTool({").slice(1).find((b) => b.includes(`name: "${name}"`)));
  }
  const names = [];
  for (const b of blocks) {
    const name = /name:\s*"([^"]+)"/.exec(b)[1];
    names.push(name);
    assert.equal(Number(/tier:\s*(\d)/.exec(b)[1]), name === "update_signal" ? 2 : 1, name);
    const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    addSharedRead(b, read, t);
    assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...read].sort(), name);
  }
  assert.deepEqual(names, ["raise_signal", "resolve_signal", "get_signals", "get_dispatch_plan", "deliver_signals",
    "update_signal", "send_alfred_push", "log_claude_notification"]);
  for (const name of ["send_alfred_push", "log_claude_notification"]) {
    assert.ok("started_by" in registered.find((r) => r.name === name).cfg.inputSchema, name);
  }
});

test("Notification routing 13b: started_by is required on the three sender tools", () => {
  // zod is stubbed, so read the registration source.
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  for (const name of ["create_reminder", "send_alfred_push", "log_claude_notification"]) {
    const block = src.split(`server.registerTool(\n    "${name}",`)[1].split("server.registerTool(")[0];
    const line = block.split("\n").find((l) => l.trim().startsWith("started_by:"));
    assert.ok(line, name);
    assert.ok(!line.includes(".optional()"), name);
    assert.match(block, /started_by is required/, name);
    assert.ok("started_by" in registered.find((r) => r.name === name).cfg.inputSchema, name);
  }
  assert.match(registered.find((r) => r.name === "create_reminder").cfg.description, /task:\*\) is refused/);
});

const SHARED_READ_OPTIONS = ["limit", "offset", "ids", "include", "archived", "no_context"];

/** A readTable tool reads the shared options through platform-read.ts (which validates them), not args.<key>. */
function addSharedRead(block, read, t) {
  if (block.includes("readTable(")) for (const k of SHARED_READ_OPTIONS) if (k in (t.cfg.inputSchema ?? {})) read.add(k);
}

test("MCP read access S8: the Alfred list tools advertise the shared read options", () => {
  const expected = {
    get_items: ["context_id", "tags", "search_text", "status", ...SHARED_READ_OPTIONS],
    search_items: ["query", "status", ...SHARED_READ_OPTIONS],
    get_intents: ["context_id", "search_text", "tags", "include_archived", "recurring_only", "status", ...SHARED_READ_OPTIONS],
    get_events: ["date_from", "date_to", "context_id", "intent_id", "include_archived", "limit", "offset", "ids", "archived", "no_context"],
    get_collections: ["context_id", "limit", "offset", "ids", "archived", "no_context"],
    get_inbox: ["ai_status", "source_type", "source_app", "limit", "offset", "ids", "archived"],
    get_contexts: ["shared", "limit", "offset", "ids", "archived"],
  };
  for (const [name, keys] of Object.entries(expected)) {
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...keys].sort(), name);
  }
});

test("get_records advertises its own args plus the shared read options", () => {
  const src = readFileSync(join(TOOLS, "records.ts"), "utf-8").split("export const getRecordsTool")[1];
  const read = new Set([...src.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
  for (const shared of ["limit", "offset", "ids", "include", "archived", "no_context"]) read.add(shared);
  const t = registered.find((r) => r.name === "get_records");
  assert.ok(t, "get_records not registered");
  assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...read].sort());
});

test("Restructure P3: source_app is advertised where it is accepted", () => {
  for (const name of ["create_inbox_item", "update_inbox_item", "archive_inbox_item"]) {
    const t = registered.find((r) => r.name === name);
    assert.ok("source_app" in (t.cfg.inputSchema ?? {}), `${name} lacks source_app`);
  }
});

test("reminder schemas advertise exactly the args their handlers read", () => {
  const src = readFileSync(join(TOOLS, "reminders.ts"), "utf-8");
  const blocks = src.split("defineTool({").slice(1);
  assert.equal(blocks.length, 3, `expected 3 reminder tools, found ${blocks.length}`);
  for (const b of blocks) {
    const name = /name:\s*"([^"]+)"/.exec(b)[1];
    const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    addSharedRead(b, read, t);
    assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...read].sort(), name);
  }
});

test("Warren Buffet schemas advertise exactly the args their handlers read", () => {
  const src = readFileSync(join(TOOLS, "warren-buffet.ts"), "utf-8");
  const blocks = src.split("defineTool({").slice(1);
  assert.equal(blocks.length, 8, `expected 8 tools in warren-buffet.ts, found ${blocks.length}`);
  const tiers = {};
  for (const b of blocks) {
    const name = /name:\s*"([^"]+)"/.exec(b)[1];
    tiers[name] = Number(/tier:\s*(\d)/.exec(b)[1]);
    const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    addSharedRead(b, read, t);
    assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...read].sort(), name);
  }
  assert.deepEqual(tiers, {
    get_wb_accounts: 1, get_wb_balance_history: 1, get_wb_net_worth: 1, get_wb_transactions: 1,
    get_wb_holdings: 1, update_wb_account: 2, create_wb_manual_account: 1, record_wb_balance: 2,
  });
});

test("Warren Buffet Phase 4 schemas advertise exactly the args their handlers read, at the agreed tiers", () => {
  const src = readFileSync(join(TOOLS, "warren-buffet-p4.ts"), "utf-8");
  const desc = (n) => registered.find((r) => r.name === n).cfg.description;
  const tiers = {};
  for (const b of src.split("defineTool({").slice(1)) {
    const name = /name:\s*"([^"]+)"/.exec(b)[1];
    tiers[name] = Number(/tier:\s*(\d)/.exec(b)[1]);
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...read].sort(), name);
  }
  assert.deepEqual(tiers, { set_wb_order_item_tags: 2, split_wb_order_charges: 2, record_wb_subscription_review: 2 });
  assert.match(desc("record_wb_subscription_review"), /changes nothing else on the subscription/);
  assert.match(desc("record_wb_subscription_review"), /required unless the verdict is cancel/);
  assert.match(desc("get_wb_subscriptions"), /usage_clues.*last_reviewed_on and last_verdict/);
  const subs = registered.find((r) => r.name === "get_wb_subscriptions").cfg.inputSchema;
  for (const k of ["ids", "offset", "limit"]) assert.ok(k in subs, `get_wb_subscriptions advertises ${k}`);
});

test("Warren Buffet Phase 2 schemas advertise exactly the args their handlers read, at the agreed tiers", () => {
  const src = readFileSync(join(TOOLS, "warren-buffet-p2.ts"), "utf-8");
  // Args read in shared helpers count for every block that calls them; their
  // bodies are cut out first so they are not read as part of a block above them.
  const helperArgs = {};
  let rest = src;
  for (const h of ["ruleFields", "fixArgs", "fixAction", "subscriptionPage"]) {
    const start = rest.search(new RegExp(`(export )?(async )?function ${h}\\(`));
    const body = rest.slice(start).split("\n}\n")[0];
    helperArgs[h] = [...body.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]);
    rest = rest.replace(body, "");
  }
  const blocks = rest.split("defineTool({").slice(1);
  assert.equal(blocks.length, 25, `expected 25 tools in warren-buffet-p2.ts, found ${blocks.length}`);
  const tiers = {};
  for (const b of blocks) {
    const name = /name:\s*"([^"]+)"/.exec(b)[1];
    tiers[name] = Number(/tier:\s*(\d)/.exec(b)[1]);
    const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    for (const [h, keys] of Object.entries(helperArgs)) if (b.includes(`${h}(`)) keys.forEach((k) => read.add(k));
    if (tiers[name] === 3) read.add("confirmed");
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    addSharedRead(b, read, t);
    assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...read].sort(), name);
  }
  assert.deepEqual(tiers, {
    get_wb_review_queue: 1, get_wb_tags: 1, create_wb_tag: 1, update_wb_tag: 2, get_wb_merchants: 1,
    upsert_wb_merchant: 2, get_wb_rules: 1, create_wb_rule: 2, update_wb_rule: 2, get_wb_rule_preview: 1,
    create_wb_rule_from_transaction: 3, tag_wb_transactions: 2, set_wb_transaction_kind: 2, split_wb_transaction: 2,
    mark_wb_reviewed: 2, reprocess_wb_transactions: 2, get_wb_spending: 1, get_wb_cash_flow: 1,
    get_wb_subscriptions: 1, upsert_wb_subscription: 2, record_wb_subscription_price: 2,
    set_wb_transaction_subscription: 2, get_wb_rule_health: 1, bulk_create_wb_taxonomy: 3, acknowledge_wb_rule_health: 2,
  });
});

test("Warren Buffet Phase 3 schemas advertise exactly the args their handlers read, at the agreed tiers", () => {
  const src = readFileSync(join(TOOLS, "warren-buffet-p3.ts"), "utf-8");
  const helperArgs = {};
  let rest = src;
  for (const h of ["itemFields", "settingsFields", "matchPlan"]) {
    const start = rest.search(new RegExp(`(export )?(async )?function ${h}\\(`));
    const body = rest.slice(start).split("\n}\n")[0];
    helperArgs[h] = [...body.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]);
    rest = rest.replace(body, "");
  }
  const blocks = rest.split("defineTool({").slice(1);
  assert.equal(blocks.length, 19, `expected 19 tools in warren-buffet-p3.ts, found ${blocks.length}`);
  const tiers = {};
  for (const b of blocks) {
    const name = /name:\s*"([^"]+)"/.exec(b)[1];
    tiers[name] = Number(/tier:\s*(\d)/.exec(b)[1]);
    const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    for (const [h, keys] of Object.entries(helperArgs)) if (b.includes(`${h}(`)) keys.forEach((k) => read.add(k));
    if (tiers[name] === 3) read.add("confirmed");
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    addSharedRead(b, read, t);
    assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...read].sort(), name);
  }
  assert.deepEqual(tiers, {
    get_wb_projects: 1, get_wb_planned_items: 1, get_wb_planned_matches: 1, get_wb_settings: 1, get_wb_free_cash: 1,
    get_wb_true_cost: 1, get_wb_cash_projection: 1, upsert_wb_project: 2, upsert_wb_planned_item: 2,
    create_wb_planned_match: 3, update_wb_planned_match: 2, set_wb_transaction_project: 2, update_wb_settings: 3,
    get_wb_project_summary: 1, get_wb_missed_dates: 1, mark_wb_missed_dates_not_needed: 2, unconfirm_wb_planned_match: 2,
    get_wb_action_items: 1, get_wb_order_items: 1,
  });
});

test("Warren Buffet Step 9c descriptions explain the to-do list and the card fields", () => {
  const desc = (n) => registered.find((r) => r.name === n).cfg.description;
  const d = desc("get_wb_action_items");
  for (const s of ["flags", "reconcile", "overdue", "coming_up", "big_bites", "card_bills", "needs_attention",
                   "money_intentions", "money_inbox", "below_floor"]) assert.match(d, new RegExp(`\\b${s}\\b`));
  assert.match(d, /link_kind/);
  assert.match(d, /todo \(what to do about it\)/);
  assert.match(d, /shortfall_30d is the amount to move from the reserve/);
  assert.doesNotMatch(d, /shortfall_then|shortfall_at_low/);
  assert.match(d, /never mark, match or change anything from it without asking/);
  assert.doesNotMatch(d, /do not retry/i);
  assert.match(desc("update_wb_account"), /statement_close_day, payment_due_day and autopay/);
});

test("Warren Buffet Step 9f: fee flag rules in the description, and a note on mark_wb_reviewed", () => {
  const desc = (n) => registered.find((r) => r.name === n).cfg.description;
  const d = desc("get_wb_action_items");
  assert.match(d, /last 90 days/);
  assert.match(d, /turns a flag info, with refund .* but does not clear it/);
  assert.match(d, /clears only when the charge is reviewed and has a note/);
  assert.match(d, /path is the way there/);
  assert.match(d, /- cash_flow: .*last_30_actual.*next_30_projected.*typical_month.*runway_months/);
  assert.match(d, /big true marks money out over big_amount/);
  const r = registered.find((t) => t.name === "mark_wb_reviewed");
  assert.ok(r.cfg.inputSchema.note, "mark_wb_reviewed has note");
  assert.match(r.cfg.description, /one transaction only/);
});

test("Warren Buffet Step 8b descriptions say when to use each tool and its key rule", () => {
  const desc = (n) => registered.find((r) => r.name === n).cfg.description;
  assert.match(desc("get_wb_free_cash"), /can we afford X/);
  assert.match(desc("get_wb_free_cash"), /This writes nothing/);
  assert.match(desc("get_wb_free_cash"), /days_sooner/);
  assert.match(desc("get_wb_free_cash"), /days_sooner_at_least/);
  assert.doesNotMatch(desc("get_wb_free_cash"), /affordable/);
  assert.match(desc("unconfirm_wb_planned_match"), /never changes the planned item's stage by itself/);
  assert.match(desc("unconfirm_wb_planned_match"), /paid_not_covered/);
  assert.match(desc("unconfirm_wb_planned_match"), /invoiced/);
  assert.match(desc("upsert_wb_planned_item"), /backdated_from/);
  assert.match(desc("upsert_wb_planned_item"), /backdate: false/);
  assert.match(desc("get_wb_missed_dates"), /within_window/);
  assert.match(desc("mark_wb_missed_dates_not_needed"), /undo: true/);
  assert.match(desc("get_wb_project_summary"), /measured against spent, not net/);
  assert.match(desc("get_wb_planned_items"), /over_matched/);
  assert.match(desc("get_wb_transactions"), /project_names/);
  for (const n of ["get_wb_project_summary", "get_wb_missed_dates", "unconfirm_wb_planned_match"]) {
    assert.match(desc(n), /money in is positive, money out is negative/, n);
  }
});

test("Warren Buffet Phase 3 descriptions", () => {
  const desc = (n) => registered.find((r) => r.name === n).cfg.description;
  for (const n of ["get_wb_planned_items", "get_wb_planned_matches", "get_wb_free_cash", "get_wb_true_cost",
                   "get_wb_cash_projection", "upsert_wb_planned_item", "create_wb_planned_match"]) {
    assert.match(desc(n), /money in is positive, money out is negative/, n);
  }
  assert.match(desc("get_wb_cash_projection"), /Never every day/);
  assert.match(desc("get_wb_free_cash"), /unused credit never counts/);
  assert.match(desc("create_wb_planned_match"), /Without confirmed: true this returns a proposal/);
  assert.match(desc("update_wb_settings"), /never choose a floor for him/);
  assert.match(desc("upsert_wb_planned_item"), /never suggested/);
  assert.match(desc("get_wb_review_queue"), /planned_match/);
  // No real amounts in descriptions: every number is a limit, a count of days or months, or a tier.
  for (const r of registered.filter((x) => /_wb_/.test(x.name))) {
    assert.doesNotMatch(r.cfg.description, /\$\s?\d/, r.name);
  }
});

test("Warren Buffet Phase 2 descriptions state the sign rule, the manual rule and merchant matching", () => {
  const wb = registered.filter((r) => /_wb_/.test(r.name));
  const desc = (n) => wb.find((r) => r.name === n).cfg.description;
  for (const n of ["get_wb_review_queue", "set_wb_transaction_kind", "split_wb_transaction", "get_wb_spending", "get_wb_cash_flow", "get_wb_transactions"]) {
    assert.match(desc(n), /money in is positive, money out is negative/, n);
  }
  for (const n of ["upsert_wb_merchant", "create_wb_rule", "update_wb_rule", "create_wb_rule_from_transaction", "tag_wb_transactions", "set_wb_transaction_kind", "reprocess_wb_transactions"]) {
    assert.match(desc(n), /never overwritten by rules/, n);
    assert.match(desc(n), /removed by hand or by Claude is never put back by rules/, n);
  }
  assert.match(desc("get_wb_transactions"), /excluded_tags/);
  assert.match(desc("upsert_wb_subscription"), /every 2 weeks is 2 \+ week/);
  assert.match(desc("set_wb_transaction_subscription"), /never relinks/);
  assert.match(desc("get_wb_rule_health"), /propose fixes, do not apply them/);
  assert.match(desc("get_wb_rule_health"), /counts_by_finding, acknowledged_hidden, items/);
  assert.match(desc("get_wb_rule_health"), /more than both 1\.5 times its expected interval and 30 days/);
  assert.match(desc("get_wb_rule_health"), /tag swapped on 2, removed on 2 \(of 5\)/);
  assert.match(desc("get_wb_rule_health"), /the project it set changed or removed/);
  assert.doesNotMatch(desc("get_wb_rule_health"), /older than 14 days/);
  assert.match(desc("acknowledge_wb_rule_health"), /comes back by itself if its n grows/);
  assert.match(desc("bulk_create_wb_taxonomy"), /dry run: it returns what would be created/);
  assert.match(desc("bulk_create_wb_taxonomy"), /removed by hand or by Claude is never put back by rules/);
  for (const n of ["get_wb_subscriptions", "upsert_wb_subscription", "record_wb_subscription_price", "set_wb_transaction_subscription"]) {
    assert.match(desc(n), /never accepted automatically/, n);
    assert.match(desc(n), /Insurance label, not a subscription/, n);
  }
  assert.match(desc("upsert_wb_subscription"), /not_subscription: true/);
  assert.match(desc("record_wb_subscription_price"), /record the old price too/);
  assert.match(desc("get_wb_review_queue"), /price_change.*new_recurring/);
  for (const n of ["get_wb_rules", "create_wb_rule", "update_wb_rule", "get_wb_rule_preview", "create_wb_rule_from_transaction",
                   "get_wb_rule_health", "bulk_create_wb_taxonomy"]) {
    assert.match(desc(n), /match on merchants/, n);
  }
});

test("Drive Mix schemas advertise exactly the args their handlers read, at the spec's tiers", () => {
  const src = readFileSync(join(TOOLS, "dj-drive-mix.ts"), "utf-8");
  // Args read inside the shared helpers count for every block that calls them.
  // Helper bodies are cut out first so they are not read as part of the tool block above them.
  const helperArgs = {};
  let rest = src;
  for (const h of ["pickParams", "artistPlan"]) {
    const start = rest.search(new RegExp(`(export )?(async )?function ${h}\\(`));
    const body = rest.slice(start).split("\n}\n")[0];
    helperArgs[h] = [...body.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]);
    rest = rest.replace(body, "");
  }
  const blocks = rest.split("defineTool({").slice(1);
  assert.equal(blocks.length, 9, `expected 9 tools in dj-drive-mix.ts, found ${blocks.length}`);
  const tiers = {};
  for (const b of blocks) {
    const name = /name:\s*"([^"]+)"/.exec(b)[1];
    tiers[name] = Number(/tier:\s*(\d)/.exec(b)[1]);
    const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    for (const [h, keys] of Object.entries(helperArgs)) if (b.includes(`${h}(`)) keys.forEach((k) => read.add(k));
    if (tiers[name] === 3) read.add("confirmed");
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    addSharedRead(b, read, t);
    assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...read].sort(), name);
  }
  assert.deepEqual(tiers, {
    get_drive_mix_songs: 1, create_drive_mix_songs: 1, update_drive_mix_songs: 2, update_drive_mix_artist: 3,
    get_drive_mix_pick: 1, get_drive_mix_simulation: 1, create_drive_mix_serving: 2, create_drive_mix_sweep: 1,
    update_drive_mix_thumbs: 2,
  });
});

test("Overwatch Steps 13 and 14 schemas advertise exactly the args their handlers read, at the spec's tiers", () => {
  const tiers = {};
  for (const file of ["overwatch-activity.ts", "overwatch-projects.ts", "overwatch-plan.ts", "overwatch-inventory.ts", "overwatch-nightly.ts"]) {
    let src = readFileSync(join(TOOLS, file), "utf-8");
    // planPatch reads the plan fields for update_project_plan; they are listed in PLAN_FIELDS.
    const planFields = [...(/const PLAN_FIELDS = \[([\s\S]*?)\]/.exec(src)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
    // Helper bodies are cut out, and their args counted for the tools that call them.
    const helperArgs = {};
    for (const h of ["planPatch", "planInput"]) {
      const start = src.indexOf(`export function ${h}(`);
      if (start < 0) continue;
      const body = src.slice(start).split("\n}\n")[0];
      helperArgs[h] = [...body.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]);
      src = src.replace(body, "");
    }
    for (const b of src.split("defineTool({").slice(1)) {
      const name = /name:\s*"([^"]+)"/.exec(b)[1];
      tiers[name] = Number(/tier:\s*(\d)/.exec(b)[1]);
      const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
      if (b.includes("planPatch(")) planFields.forEach((k) => read.add(k));
      for (const [h, keys] of Object.entries(helperArgs)) if (b.includes(`${h}(`)) keys.forEach((k) => read.add(k));
      if (tiers[name] === 3) read.add("confirmed");
      const t = registered.find((r) => r.name === name);
      assert.ok(t, `${name} not registered`);
      addSharedRead(b, read, t);
      assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), [...read].sort(), name);
    }
  }
  assert.deepEqual(tiers, {
    get_activity: 1, log_activity: 1, get_project_plans: 1, update_project_plan: 2,
    get_project_links: 1, create_project_link: 2, record_project_estimate: 2, get_project_estimates: 1,
    get_overwatch_plan: 1, create_overwatch_plan: 3, update_overwatch_checks: 2, get_delivery_rules: 1,
    add_delivery_override: 3, end_delivery_override: 3,
    get_overwatch_watch: 1, create_overwatch_watch: 2, update_overwatch_watch: 2,
    get_overwatch_notes: 1, create_overwatch_note: 2, get_claim_blocks: 1, update_app_profile: 2,
    record_seen_releases: 1, log_friction: 1, get_friction: 1, update_friction: 2,
    get_platform_inventory: 1, get_open_work: 1, get_finish_summaries: 1, mark_finish_summaries_reviewed: 2,
    get_overwatch_nightly_counts: 1,
  });
});

test("get_inbox filters by source_app, and none means unrouted", () => {
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  const block = src.split("const getInboxTool = defineTool({")[1].split("\n});\n")[0];
  assert.match(block, /sourceApp === "none"\) q = q\.is\("source_app", null\)/);
  assert.match(block, /else if \(sourceApp\) q = q\.eq\("source_app", sourceApp\)/);
  assert.match(block, /source_app must be an app id from get_apps, or "none"/);
});

test("the inbox tools take suggested_group_id and show the group beside it (Overwatch 8c)", () => {
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  const block = (name) => src.split(`const ${name} = defineTool({`)[1].split("\n});\n")[0];
  assert.match(block("createInboxItemTool"), /suggested_group_id: suggestedGroupId/);
  assert.match(block("createInboxItemTool"), /withSuggestedGroups\(ctx\.db, \[data\]\)/);
  assert.match(block("updateInboxItemTool"), /checkSuggestedGroupId\("update_inbox_item", args\.suggested_group_id, \{ allowNull: true \}\)/);
  assert.match(block("getInboxTool"), /attach: async \(rows\) => \(\{ rows: await withSuggestedGroups\(ctx\.db, rows\) \}\)/);
  for (const name of ["create_inbox_item", "update_inbox_item"]) {
    const t = registered.find((r) => r.name === name);
    assert.ok(Object.keys(t.cfg.inputSchema).includes("suggested_group_id"), `${name} does not advertise suggested_group_id`);
  }
});

test("the platform tools take any app id, not a fixed list", () => {
  // Overwatch Step 5: apps(id) is the list, enforced by a foreign key.
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  assert.equal(src.match(/^\s+app: z\.enum\(/gm), null);
  // +2 for raise_signal and resolve_signal (notification routing).
  assert.equal(src.match(/^\s+app: z\.string\(\)(\.optional\(\))?\.describe\("[^"]*get_apps/gm).length, 8);
});

test("create_job_application stays UNGATED", () => {
  // ⚠️ ASSERTS AN ABSENCE ON PURPOSE. Alex logs about three applications a day.
  // Promoting this to tier 3 would add a `confirmed` param and turn every
  // capture into two round trips to record a fact he just stated — and a
  // capture step people confirm three times a day is one they stop using. The
  // duplicate guard, not a prompt, is what catches the realistic mistake. If
  // this ever becomes gated, that should be a decision, not a drive-by.
  const t = registered.find((r) => r.name === "create_job_application");
  assert.ok(t, "create_job_application not registered");
  assert.ok(!Object.keys(t.cfg.inputSchema ?? {}).includes("confirmed"),
    "create_job_application now advertises `confirmed` — was the tier change deliberate?");
});

test("Ken schemas advertise exactly the args their handlers read", () => {
  // A param honored but unadvertised is invisible to every future session; one
  // advertised but ignored is a lie to the caller. The handler is the source of
  // truth, so this reads ken.ts itself: one block per defineTool call, and every
  // `args.<key>` inside it. Tier 3 adds `confirmed`, which defineTool's gate reads.
  const src = readFileSync(join(TOOLS, "ken.ts"), "utf-8");
  const blocks = src.split("defineTool({").slice(1);
  assert.equal(blocks.length, 12, `expected 12 Ken tools in ken.ts, found ${blocks.length}`);
  for (const b of blocks) {
    const name = /name:\s*"([^"]+)"/.exec(b)[1];
    const tier = Number(/tier:\s*(\d)/.exec(b)[1]);
    const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    if (tier === 3) read.add("confirmed");
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    const advertised = Object.keys(t.cfg.inputSchema ?? {}).sort();
    // A readTable tool reads the shared options through platform-read.ts, which validates them.
    if (b.includes("readTable(")) for (const k of SHARED_READ_OPTIONS) if (advertised.includes(k)) read.add(k);
    assert.deepEqual(advertised, [...read].sort(),
      `${name}: schema advertises [${advertised}] but the handler reads [${[...read].sort()}]`);
  }
});

test("the SAM practice plan tools are registered, and the pass/session reads take the plan filters", () => {
  for (const name of ["get_sam_practice_plan", "get_sam_practice_plans", "get_sam_plan_progress",
                      "get_sam_goals", "create_sam_practice_plan", "update_sam_plan_review_note",
                      "update_sam_song_goal", "create_sam_goal", "update_sam_goal"]) {
    assert.ok(registered.some((r) => r.name === name), `${name} not registered`);
  }
  for (const name of ["get_sam_passes", "get_sam_sessions"]) {
    const keys = Object.keys(registered.find((r) => r.name === name).cfg.inputSchema ?? {});
    for (const k of ["plan_id", "plan_item_id"]) {
      assert.ok(keys.includes(k), `${name} input schema is missing ${k}`);
    }
  }
  // The handlers in index.ts must pass them through, or the schema is a lie.
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  for (const tool of ["getSamPassesTool", "getSamSessionsTool"]) {
    const block = src.split(`const ${tool} = defineTool({`)[1].split("\n});")[0];
    for (const k of ["plan_id", "plan_item_id"]) {
      assert.match(block, new RegExp(`${k}: args\\.${k}\\b`), `${tool} does not pass ${k}`);
    }
  }
});

test("SAM plan schemas advertise exactly the args their handlers read", () => {
  // Same rule as the Ken test. Two tools read args through helper functions
  // (normalisePlanInput, planSongGoal), so a helper's reads count for every
  // tool body that calls it. `args[k]` lookups inside planSongGoal cover keys
  // that also appear literally, so literal `args.<key>` reads are enough.
  const src = readFileSync(join(TOOLS, "sam-plans.ts"), "utf-8").replace(/\r\n/g, "\n");
  const helpers = {};
  for (const m of src.matchAll(/^export (?:async )?function (\w+)\(([^)]*)\)[^{]*\{([\s\S]*?)^\}/gm)) {
    if (/\bargs\b/.test(m[2])) helpers[m[1]] = new Set([...m[3].matchAll(/\bargs\.(\w+)/g)].map((x) => x[1]));
  }
  assert.ok(helpers.normalisePlanInput && helpers.planSongGoal, "helper functions not found in sam-plans.ts");
  const blocks = src.split("defineTool({").slice(1).map((b) => b.split("\n});")[0]);
  assert.equal(blocks.length, 9, `expected 9 tools in sam-plans.ts, found ${blocks.length}`);
  for (const b of blocks) {
    const name = /name:\s*"([^"]+)"/.exec(b)[1];
    const tier = Number(/tier:\s*(\d)/.exec(b)[1]);
    const read = new Set([...b.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]));
    for (const [fn, keys] of Object.entries(helpers)) {
      if (new RegExp(`\\b${fn}\\(`).test(b)) for (const k of keys) read.add(k);
    }
    if (tier === 3) read.add("confirmed");
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    addSharedRead(b, read, t);
    const advertised = Object.keys(t.cfg.inputSchema ?? {}).sort();
    assert.deepEqual(advertised, [...read].sort(),
      `${name}: schema advertises [${advertised}] but the handler reads [${[...read].sort()}]`);
  }
});

test("create_sam_practice_plan: items may repeat a range and take a plan-wide position (migration 216)", () => {
  const t = registered.find((r) => r.name === "create_sam_practice_plan");
  assert.match(t.cfg.description, /Its items may repeat a range/);
  assert.match(t.cfg.description, /give every item a `position`/);
  assert.match(t.cfg.description, /giving some but not all is refused/);
  assert.doesNotMatch(t.cfg.description, /A song may appear once; put all/);
  const item = t.cfg.inputSchema.songs.element.shape.items.unwrap().element.shape;
  assert.ok(item.position, "items advertise position");
});

test("create_sam_snippet registers and advertises exactly the args its handler reads", () => {
  const t = registered.find((r) => r.name === "create_sam_snippet");
  assert.ok(t, "create_sam_snippet not registered");
  const src = readFileSync(join(TOOLS, "sam-snippets.ts"), "utf-8");
  const block = src.split("defineTool({")[1];
  assert.match(block, /tier:\s*1\b/);
  const read = [...new Set([...block.matchAll(/\bargs\.(\w+)/g)].map((m) => m[1]))].sort();
  assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(), read);
  // warmup_ladder joined in milestone 4: a passage can be created with its ramp.
  assert.deepEqual(read, ["end_measure", "hand_mode", "rest_measures", "song_id", "start_measure", "warmup_ladder"]);
});

test("get_sam_measure_stats registers with the params its handler reads", () => {
  const t = registered.find((r) => r.name === "get_sam_measure_stats");
  assert.ok(t, "get_sam_measure_stats not registered");
  assert.deepEqual(Object.keys(t.cfg.inputSchema ?? {}).sort(),
    ["date_from", "date_to", "end_measure", "include_warmup", "limit", "snippet_id", "song_id", "start_measure"]);
  // The description must carry the calibration-vs-error warning: a future
  // reader must not take a large mean offset as bad playing.
  assert.match(t.cfg.description, /CALIBRATION PLUS ERROR/);
  assert.match(t.cfg.description, /interval_ratio/);
});

test("no duplicate tool names", () => {
  const seen = new Set(), dupes = [];
  for (const r of registered) { if (seen.has(r.name)) dupes.push(r.name); seen.add(r.name); }
  assert.deepEqual(dupes, [], `duplicate registrations: ${dupes.join(", ")}`);
});

// ===========================================================================
// JOB-SEARCH HANDLER TESTS — considering and passed
// ===========================================================================
// The tests above this line assert REGISTRATION with zod stubbed, which cannot
// reach a handler. These run the real handlers against a fake database, using
// the harness from sam-snippets.test.mjs: platform.ts loaded REAL with only its
// Deno/JSR imports stubbed, so calls go through defineTool and ctx.db is the
// fake below.
//
// ⚠️ THE CONDITIONAL-EFFORT RULE LIVES IN TWO PLACES ON PURPOSE. The handlers
// enforce it (so the caller gets a sentence naming the rule) AND
// job_applications_effort_when_applied enforces it in the database, which is the
// authority. A fake database cannot check a CHECK constraint, so what these
// assert is that the HANDLER refuses FIRST — which is exactly the layer that
// would rot silently, because the constraint would keep catching the write
// either way and the caller would merely stop being told why.

const JOB_DIR = mkdtempSync(join(tmpdir(), "job-apps-"));

writeFileSync(join(JOB_DIR, "stub_supabase.ts"),
  "export const createClient = () => globalThis.__fakeJobDb;\n");
writeFileSync(join(JOB_DIR, "stub_crypto.ts"),
  "export const crypto = { subtle: { digest: async () => new Uint8Array(16).buffer } };\n");

let jobPlatformSrc = readFileSync(join(HERE, "..", "_shared", "platform.ts"), "utf-8");
for (const [from, to] of [
  ['import { createClient } from "jsr:@supabase/supabase-js@2";', 'import { createClient } from "./stub_supabase.ts";'],
  ['import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";', "type SupabaseClient = any;"],
  ['import { crypto as stdCrypto } from "jsr:@std/crypto";', 'import { crypto as stdCrypto } from "./stub_crypto.ts";'],
]) {
  if (!jobPlatformSrc.includes(from)) throw new Error(`platform.ts import changed — update this test: ${from}`);
  jobPlatformSrc = jobPlatformSrc.replace(from, to);
}
writeFileSync(join(JOB_DIR, "platform.ts"), jobPlatformSrc);
writeFileSync(join(JOB_DIR, "platform-read.ts"),
  readFileSync(join(HERE, "..", "_shared", "platform-read.ts"), "utf-8"));

const JOB_IMPORT = 'import { clampLimit, defineTool, envelope, readTable } from "../platform.ts";';
const jobSrc = readFileSync(join(TOOLS, "job-applications.ts"), "utf-8");
if (!jobSrc.includes(JOB_IMPORT)) throw new Error("job-applications.ts import line changed — update this test.");
writeFileSync(join(JOB_DIR, "job-applications.ts"),
  jobSrc.replace(JOB_IMPORT, 'import { clampLimit, defineTool, envelope, readTable } from "./platform.ts";'));
const JOB_SETTINGS = {
  table: "job_applications",
  columns: ["id", "user_id", "applied_on", "org", "role", "source", "fit", "effort", "status", "deadline", "next_action",
    "next_action_due", "notes", "created_at", "posting_url", "duplicate_of", "source_inbox_id"].map((name) => ({ name, type: "text" })),
  secret_columns: [], heavy_columns: [], has_context_id: false, has_archived: false, has_status: true,
};

globalThis.Deno ??= { env: { get: () => "stub" } };
const jobs = await import(pathToFileURL(join(JOB_DIR, "job-applications.ts")).href);

const jb64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const JOB_REQ = new Request("http://localhost/", {
  headers: { Authorization: `Bearer ${jb64({ alg: "none" })}.${jb64({ sub: "user-1" })}.sig` },
});

// --- fake database ---------------------------------------------------------
// Only the operators these four handlers actually use. ilike keeps the
// database's own semantics — case-insensitive, with % and _ as wildcards —
// because the duplicate guard and the same-org scan both NARROW with ilike and
// then re-check in the handler, and a fake that treated the pattern literally
// would make that re-check look unnecessary.
function makeJobDb(rows = []) {
  const table = rows.map((r) => ({ ...r }));
  let seq = 0;
  const ilikeRe = (pat) =>
    new RegExp(
      "^" + String(pat)
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/%/g, ".*")
        .replace(/_/g, ".") + "$",
      "i",
    );
  return {
    table,
    rpc(name) {
      // The budget guard, and the read settings readTable asks for (get_job_applications).
      if (name === "platform_read_settings") return Promise.resolve({ data: [JOB_SETTINGS], error: null });
      return Promise.resolve({ data: [{ allowed: true, message: "" }], error: null });
    },
    from() {
      const st = { op: "select", payload: null, filters: [], orders: [], limit: null, range: null };
      const api = {
        select() { return api; },
        eq(c, v) { st.filters.push((r) => r[c] === v); return api; },
        neq(c, v) { st.filters.push((r) => r[c] !== v); return api; },
        in(c, vs) { st.filters.push((r) => vs.includes(r[c])); return api; },
        gte(c, v) { st.filters.push((r) => String(r[c]) >= String(v)); return api; },
        lt(c, v) { st.filters.push((r) => r[c] != null && String(r[c]) < String(v)); return api; },
        ilike(c, pat) { const re = ilikeRe(pat); st.filters.push((r) => re.test(String(r[c] ?? ""))); return api; },
        order(c, o = {}) { st.orders.push([c, o.ascending !== false]); return api; },
        limit(n) { st.limit = n; return api; },
        range(a, b) { st.range = [a, b]; return api; },
        insert(p) { st.op = "insert"; st.payload = p; return api; },
        update(p) { st.op = "update"; st.payload = p; return api; },
        maybeSingle() { return run().then((r) => ({ ...r, data: r.data[0] ?? null })); },
        single() {
          return run().then((r) => r.data.length === 1
            ? { ...r, data: r.data[0] }
            : { data: null, error: { message: "not one row" } });
        },
        then(res, rej) { return run().then(res, rej); },
      };
      function run() {
        if (st.op === "insert") {
          const rec = {
            id: `00000000-0000-4000-8000-9${String(++seq).padStart(11, "0")}`,
            user_id: "user-1", effort: null, deadline: null, next_action: null,
            next_action_due: null, notes: null, created_at: "2026-09-23T10:00:00Z",
            ...st.payload,
          };
          table.push(rec);
          return Promise.resolve({ data: [rec], error: null });
        }
        let matched = table.filter((r) => st.filters.every((f) => f(r)));
        if (st.op === "update") {
          matched.forEach((r) => Object.assign(r, st.payload));
          return Promise.resolve({ data: matched, error: null });
        }
        // Multi-key, string-safe and STABLE — the job reads order by applied_on
        // then created_at, and a numeric subtraction on date strings is NaN,
        // which silently leaves rows in insertion order instead of sorting.
        for (const [c, asc] of [...st.orders].reverse()) {
          matched = matched
            .map((r, i) => [r, i])
            .sort(([a, ai], [b, bi]) => {
              const x = String(a[c] ?? ""), y = String(b[c] ?? "");
              return ((x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1)) || (ai - bi);
            })
            .map(([r]) => r);
        }
        const count = matched.length;
        if (st.limit != null) matched = matched.slice(0, st.limit);
        if (st.range) matched = matched.slice(st.range[0], st.range[1] + 1);
        return Promise.resolve({ data: matched, error: null, count });
      }
      return api;
    },
  };
}

async function callJob(tool, args, db) {
  globalThis.__fakeJobDb = db;
  return (await tool(args, JOB_REQ)).data;
}
async function jobError(tool, args, db) {
  try {
    await callJob(tool, args, db);
  } catch (e) {
    return e.message;
  }
  throw new Error(`expected a rejection for ${JSON.stringify(args)}, got none`);
}

test("VALID_JOB_STATUS carries considering and passed, and every job status enum is the SAME list", () => {
  // Enum parity. All three status-taking schemas build z.enum from this one
  // array, so the failure guarded against is a status added to the database and
  // to one description but not to the shared constant — which presents as the
  // tool rejecting a value the table accepts.
  for (const s of ["applied", "screening", "interview", "rejected", "offer",
                   "closed_no_response", "withdrawn", "considering", "passed"]) {
    assert.ok(jobs.VALID_JOB_STATUS.includes(s), `VALID_JOB_STATUS is missing ${s}`);
  }
  assert.equal(jobs.VALID_JOB_STATUS.length, 9,
    `VALID_JOB_STATUS has ${jobs.VALID_JOB_STATUS.length} entries: ${jobs.VALID_JOB_STATUS.join(", ")}`);

  // index.ts must DERIVE all three from that constant rather than re-listing.
  const src = readFileSync(join(HERE, "index.ts"), "utf-8");
  assert.match(src, /const JOB_STATUS = z\.enum\(VALID_JOB_STATUS/,
    "index.ts no longer builds JOB_STATUS from VALID_JOB_STATUS — a second list of statuses has appeared");
  for (const name of ["get_job_applications", "create_job_application", "update_job_application"]) {
    const t = registered.find((r) => r.name === name);
    assert.ok(t, `${name} not registered`);
    assert.ok(Object.keys(t.cfg.inputSchema ?? {}).includes("status"), `${name} does not advertise status`);
  }

  // And the vocabulary every description repeats must define both new statuses,
  // keep `withdrawn` meaning "applied, THEN pulled out", and say what
  // applied_on means on a row where nothing was submitted.
  assert.match(jobs.JOB_VOCAB, /considering \(seen the role, not yet decided/);
  assert.match(jobs.JOB_VOCAB, /passed \(seen the role, chose not to apply/);
  assert.match(jobs.JOB_VOCAB, /withdrawn \(Alex APPLIED and then pulled out/);
  assert.match(jobs.JOB_VOCAB, /date the ROLE WAS LOGGED/);

  // ⚠️ CHECKED IN index.ts's SOURCE, NOT IN cfg.description. The registration
  // harness above stubs job-applications.ts, so JOB_VOCAB reaches the
  // description as the chain stub's "stub" and the real sentence is not there to
  // find. The rule worth pinning is structural anyway: all four descriptions
  // APPEND the one constant, rather than paraphrasing it four times — which is
  // the drift the constant exists to prevent.
  for (const name of ["get_job_applications", "create_job_application",
                      "update_job_application", "get_job_application_sources"]) {
    const block = src.split(`"${name}",`)[1];
    assert.ok(block, `${name} is not registered in index.ts`);
    const description = block.split("inputSchema:")[0];
    assert.match(description, /\+\s*JOB_VOCAB,/,
      `${name}'s description does not end by appending the shared JOB_VOCAB constant`);
  }
});

test("create_job_application: effort is optional for considering and passed, required for every other status", async () => {
  // The point of the two new statuses is logging a role Alex has only LOOKED
  // at, where there is no effort to record because nothing was written.
  const base = { org: "Acme", role: "Engineer", source: "linkedin", fit: "high" };

  for (const status of ["considering", "passed"]) {
    const db = makeJobDb();
    const row = await callJob(jobs.createJobApplicationTool, { ...base, status }, db);
    assert.equal(row.status, status);
    assert.equal(row.effort, null, `${status} must be insertable with no effort`);
    assert.equal(db.table.length, 1, `${status} did not write a row`);
  }

  // Every other status still needs it, and the refusal must NAME the rule
  // rather than leave the caller to interpret a constraint name.
  for (const status of [undefined, "applied", "screening", "interview",
                        "rejected", "offer", "closed_no_response", "withdrawn"]) {
    const db = makeJobDb();
    const msg = await jobError(jobs.createJobApplicationTool, { ...base, status }, db);
    assert.match(msg, /`effort` is required unless status is considering or passed/,
      `status ${status ?? "(default)"}: the refusal does not name the rule: ${msg}`);
    assert.match(msg, /Nothing was written/);
    assert.equal(db.table.length, 0,
      `status ${status ?? "(default)"}: a row was written despite the missing effort`);
  }

  // With an effort, the ordinary path is unchanged.
  const ok = makeJobDb();
  const row = await callJob(jobs.createJobApplicationTool, { ...base, effort: "full" }, ok);
  assert.equal(row.status, "applied");
  assert.equal(row.effort, "full");

  // And the duplicate guard is UNTOUCHED by the new statuses: a role already
  // logged as `considering` is the row to UPDATE, not a second row to insert.
  const dupDb = makeJobDb();
  await callJob(jobs.createJobApplicationTool, { ...base, status: "considering" }, dupDb);
  const dupMsg = await jobError(jobs.createJobApplicationTool, { ...base, effort: "full" }, dupDb);
  assert.match(dupMsg, /already logged/);
  assert.match(dupMsg, /update_job_application/);
  assert.equal(dupDb.table.length, 1, "the duplicate guard let a second row through");
});

test("update_job_application: leaving considering or passed needs an effort, and the caller is TOLD so", async () => {
  const ROW = "00000000-0000-4000-8000-000000000001";
  const seed = (over) => makeJobDb([{
    id: ROW, applied_on: "2026-09-20", org: "Acme", role: "Engineer",
    source: "linkedin", fit: "high", effort: null, status: "considering",
    deadline: null, next_action: null, next_action_due: null, notes: null,
    created_at: "2026-09-20T10:00:00Z", ...over,
  }]);

  // ⚠️ THE RAW CONSTRAINT MESSAGE MUST NOT BE WHAT THE CALLER SEES. It names no
  // field that was passed and none that should be, so the next move is a guess.
  for (const status of ["applied", "screening", "interview", "rejected", "offer",
                        "closed_no_response", "withdrawn"]) {
    for (const from of ["considering", "passed"]) {
      const db = seed({ status: from });
      const msg = await jobError(jobs.updateJobApplicationTool, { id: ROW, status }, db);
      assert.match(msg, /no `effort`/, `${from} -> ${status}: ${msg}`);
      assert.match(msg, /send `effort` in the SAME call/, `${from} -> ${status}: ${msg}`);
      assert.match(msg, /Nothing was written/, `${from} -> ${status}: ${msg}`);
      assert.doesNotMatch(msg, /check constraint|job_applications_effort_when_applied/,
        `${from} -> ${status}: the database's raw constraint error reached the caller: ${msg}`);
      assert.equal(db.table[0].status, from, "the status changed despite the refusal");
    }
  }

  // Sent in the same call: allowed, and both fields land.
  const db = seed();
  const moved = await callJob(jobs.updateJobApplicationTool,
    { id: ROW, status: "applied", effort: "quick" }, db);
  assert.equal(moved.status, "applied");
  assert.equal(moved.effort, "quick");

  // Already stored on the row: no new effort needed. This is why the check is
  // made on the row that would RESULT and not on the patch alone.
  const held = seed({ status: "passed", effort: "quick" });
  assert.equal(
    (await callJob(jobs.updateJobApplicationTool, { id: ROW, status: "offer" }, held)).status,
    "offer",
  );

  // Moving INTO considering or passed needs nothing, effort stored or not.
  for (const to of ["considering", "passed"]) {
    const d = seed({ status: "applied", effort: "full" });
    assert.equal(
      (await callJob(jobs.updateJobApplicationTool, { id: ROW, status: to }, d)).status,
      to,
    );
  }
});

test("get_job_applications open_only: passed is terminal, considering is still live", async () => {
  const rows = ["applied", "screening", "interview", "offer", "considering",
                "rejected", "closed_no_response", "withdrawn", "passed"]
    .map((status, i) => ({
      id: `00000000-0000-4000-8000-00000000000${i + 1}`, applied_on: "2026-09-20",
      org: `Org ${i}`, role: "Engineer", source: "linkedin", fit: "high",
      effort: status === "considering" || status === "passed" ? null : "full",
      status, deadline: null, next_action: null, next_action_due: null,
      notes: null, created_at: `2026-09-20T10:0${i}:00Z`,
    }));
  const open = await callJob(jobs.getJobApplicationsTool, { open_only: true }, makeJobDb(rows));
  assert.deepEqual([...open.map((r) => r.status)].sort(),
    ["applied", "considering", "interview", "offer", "screening"],
    "open_only must drop rejected, closed_no_response, withdrawn AND passed, and keep considering");
});

test("get_job_application_sources excludes considering and passed from every count", async () => {
  // Two sources with identical applications, but `browse` also carries four
  // roles Alex only looked at. If those counted, browse would read 1/5 = 0.2
  // against linkedin's 1/1 — the source he checks most often would look like
  // the worst one, purely for having been checked.
  const mk = (source, status, i) => ({
    id: `00000000-0000-4000-8000-0000000000${String(i).padStart(2, "0")}`,
    applied_on: "2026-09-20", org: `Org ${i}`, role: "Engineer", source,
    fit: "high", effort: status === "considering" || status === "passed" ? null : "full",
    status, deadline: null, next_action: null, next_action_due: null, notes: null,
    created_at: "2026-09-20T10:00:00Z",
  });
  const rows = [
    mk("linkedin", "interview", 1),
    mk("browse", "interview", 2),
    mk("browse", "considering", 3),
    mk("browse", "considering", 4),
    mk("browse", "passed", 5),
    mk("browse", "passed", 6),
  ];
  const out = await callJob(jobs.getJobApplicationSourcesTool, {}, makeJobDb(rows));

  assert.deepEqual(out.sources.map((s) => s.source).sort(), ["browse", "linkedin"]);
  assert.deepEqual(out.sources.find((s) => s.source === "browse"), {
    source: "browse", total: 1, responded: 1, response_rate: 1,
    reached_interview: 1, offers: 0, waiting: 0,
  }, "the four never-submitted rows leaked into browse's counts");
  assert.equal(out.applications_counted, 2, "applications_counted must count submissions only");
  assert.equal(out.not_applied_excluded, 4);

  // A source with NOTHING but considering/passed rows must not appear at all —
  // its total would be 0 and response_rate would be 0/0, i.e. NaN.
  const onlyLooked = await callJob(jobs.getJobApplicationSourcesTool, {},
    makeJobDb([mk("browse", "considering", 7), mk("browse", "passed", 8)]));
  assert.deepEqual(onlyLooked.sources, []);
  assert.equal(onlyLooked.applications_counted, 0);
  assert.equal(onlyLooked.not_applied_excluded, 2);

  // The reading text is the only place the caller learns WHY the numbers
  // exclude them, so it has to say so — as does the tool description.
  assert.match(onlyLooked.reading, /considering or passed were never submitted/);
  assert.match(onlyLooked.reading, /lower every source's response rate/);
  // ⚠️ ASSERTED ON MEANING, NOT ON ONE SENTENCE. This read
  // "excluded from EVERY count here, `total` included" until 821bee5 reworded
  // the description to add the duplicate_of exclusion, and the test then failed
  // for a fortnight over prose while the behaviour was right. What the caller
  // must actually be told is: which statuses, that they are named in the
  // response, and that the removal happens before ANY count - `total` too.
  const desc = registered.find((r) => r.name === "get_job_application_sources").cfg.description;
  assert.match(desc, /'considering' or 'passed'|considering and passed/);
  assert.match(desc, /not_applied_excluded/);
  assert.match(desc, /before counting anything|`total` included/,
    "the description must say the removal precedes every count, total included");
});
