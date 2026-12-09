// Handler tests for switchboard-runs.ts (sb3_pages-h6v B3).
//
// Run:
//   node --experimental-strip-types --test supabase/functions/_shared/tools/switchboard-runs.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { cpSync, mkdtempSync } from "node:fs";

// As test-platform.mjs's loadTool, plus one thing: the copy lives in a temp folder, so its import of the shared
// runContract.js is pointed back at the real file (the one copy of the rules the pages use).
const SHARED = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONTRACT = resolve(SHARED, "../../../src/switchboard/runs/runContract.js");
async function load() {
  const dir = mkdtempSync(join(tmpdir(), "mcp-runs-"));
  cpSync(SHARED, join(dir, "_shared"), { recursive: true, filter: (s) => !s.endsWith(".test.mjs") });
  const p = join(dir, "_shared", "platform.ts");
  const src = readFileSync(p, "utf-8").split("\n").filter((l) => !/^import .*"jsr:/.test(l)).join("\n");
  writeFileSync(p, src.replace("export function defineTool<", "function realDefineTool<") + "\nexport const defineTool = (o) => o;\n");
  const t = join(dir, "_shared", "tools", "switchboard-runs.ts");
  const tool = readFileSync(t, "utf-8");
  assert.ok(tool.includes('"../../../../src/switchboard/runs/runContract.js"'), "the tool imports the shared runContract.js");
  writeFileSync(t, tool.replace('"../../../../src/switchboard/runs/runContract.js"', JSON.stringify(pathToFileURL(CONTRACT).href)));
  return await import(pathToFileURL(t).href);
}
const m = await load();
const contract = await import(pathToFileURL(CONTRACT).href);

// s50 (6.pg2b): every request a thread sends carries the module's manifests. These tests are of every other rule, so
// each request gets a made-up, well-formed set in place (the same object, so "reaches the database unchanged" still
// compares like with like), unless the call says noManifest. The manifest's own tests are at the end.
const manifestOf = (r) => ({
  version: 1, orgs: (r.orgs ?? []).map(({ alias, role, org_type }) => ({ alias, role, org_type })),
  identity_line: "Before its first step on each org, the run reads the org's identity.",
  steps: (Array.isArray(r.steps) ? r.steps : []).map((s) => ({ code: s?.code, group: "Steps", text: `Step ${s?.code}.` })),
  reads: [], writes: [], counts: {}, pc: { files: [], file_of_rows: null }, alfred: ["the counts and pass or fail of each step"],
});
// s50b: a data operation's rerun_manifest is the module's whole pre-check, as `sb manifest` prints it.
const rerunOf = (r) => manifestOf({ ...r, page: "precheck", steps: contract.precheckCodes(r).map((code) => ({ code })) });
function addManifests(r, row) {
  const reruns = contract.EDIT_RERUNS[r.__edit_kind];
  const page = row && Array.isArray(reruns) ? (reruns.length ? "correction" : row.page) : r.page;
  const as = { ...r, page };
  r.manifest = manifestOf(as);
  const basePage = row ? row.base_page : r.page;
  if (page === "correction") r.base_manifest = manifestOf(as);
  if (page === "dataop" || (page === "correction" && basePage === "dataop")) r.rerun_manifest = rerunOf(r);
}
for (const tool of [m.queueSwitchboardRunRequestTool, m.correctSwitchboardRunRequestTool]) {
  const handler = tool.handler;
  tool.handler = (args, ctx) => {
    const { noManifest, ...rest } = args ?? {};
    const r = rest.request;
    if (!noManifest && r && typeof r === "object" && !Array.isArray(r) && !("manifest" in r)) {
      r.__edit_kind = rest.edit_kind;
      addManifests(r, tool === m.correctSwitchboardRunRequestTool ? ctx.db.row : null);
      delete r.__edit_kind;
    }
    return handler(rest, ctx);
  };
}

const REQ_ID = "26f0cc8f-6ef0-4f14-81da-a915ad086e5b";
const PRE_ID = "11111111-2222-4333-8444-555555555555";
const REVIEW_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

/** rpc answers `reply`; a read of switchboard_run_requests answers `row` (the corrected request's page and base page). */
function fakeDb(reply = { data: { ok: true }, error: null }, row = { page: "dataop", base_page: "dataop" }) {
  const calls = [];
  return {
    calls, row,
    rpc(name, params) { calls.push([name, params]); return Promise.resolve(reply); },
    from(table) {
      const b = { select: () => b, eq: () => b, maybeSingle: () => { calls.push(["read", table]); return Promise.resolve({ data: row, error: null }); } };
      return b;
    },
  };
}
const rpcs = (db) => db.calls.filter((c) => c[0] !== "read");
const run = (tool, args, db = fakeDb()) => tool.handler(args, { db }).then((out) => ({ out, db }));
const refusal = async (tool, args, pattern) => {
  const db = fakeDb();
  await assert.rejects(tool.handler(args, { db }), pattern);
  return db;
};

const DATAOP = () => ({
  page: "dataop", project_code: "demo-x1y", headline: "UPDATES 45 GIFTS", client: "demo",
  orgs: [{ alias: "demo-prod", org_type: "production", role: "target" }, { alias: "demo-sb", org_type: "sandbox", role: "rehearsal" }],
  problem: { label: "P1", sentence: "45 gifts point at the wrong campaign." }, side_effects: "None.",
  // 7b.1 s6 (contract 1, 2): values under operation.values; the Ids inline.
  operation: { kind: "update", object: "Gift__c", values: { one: { fields: { Campaign__c: "Spring" } } } },
  selected_by: { kind: "ids", text: "45 listed ids", ids: ["a0B000000000001AAA"] }, counts: { expected: 45, total: 45 },
  // 7b.1 s6 (contract 5): the rehearsal's TEST records, which its pre-check and any rehearsal correction need.
  // s21b (revision 22): a list, one {object, soql} per object, the key field in the operation object's SELECT.
  rehearsal: { test_records: [{ object: "Gift__c", soql: "SELECT Id, Name FROM Gift__c WHERE Name LIKE 'TEST-%'" }], expect: { key_field: "Name", pick: ["TEST-1"], skip: ["TEST-2"] } },
  undo: { level: "standard", mechanics: "Sets each campaign back." },
  steps: [{ code: "still_match_backup" }, { code: "login_can_write" }, { code: "automation_unchanged" }, { code: "type_count" },
    { code: "write" }, { code: "read_back" }, { code: "save_results" }],
});

// 7b.1 s9 (contract 11): the full commit, {path, line}; the files come from the desktop helper's diff.
const REVIEW = () => ({
  repo: "demo", commit: "abc1234", commit_full: "abc1234" + "0".repeat(33),
  findings: { fixed_by_cli: [], for_you: [{ id: "F1", text: "Check this.", path: "classes/A.cls", line: 2 }] },
  notes: [{ path: "classes/A.cls", line: 2, problem_label: "P1", text: "Changed b to c." }],
});

// s40 (O31 to O40): a logic run's data operation, ids input, and the page that removes the class it kept.
const LOGIC_CLASS = { name: "GiftStageFixBatch", test_class: "GiftStageFixBatchTest", files: ["force-app/main/default/classes/GiftStageFixBatch.cls"],
  commit: "4f9c2ab71d03e5c8", input: "ids" };
const LOGIC_OP = { kind: "logic", object: "Gift__c", object_label: "Gift", writes: [{ object: "Gift__c", operation: "update", fields: ["Stage__c"] }], class: LOGIC_CLASS };
const TEMP_CODE = { delete_after: true, from: "client", removal_test: "GiftTriggerHandlerTest" };
const LOGIC = () => ({
  // s50b: a data operation names its pre-check's rehearsal sandbox (DATAOP's two orgs).
  ...DATAOP(), operation: LOGIC_OP,
  selected_by: { kind: "soql", text: "Pledged gifts paid before November.", where: "Stage__c = 'Pledged'" },
  batch_size: { size: 200, why: "The default scope." },
  code_review: { review_id: REVIEW_ID, commit: LOGIC_CLASS.commit }, temp_code: TEMP_CODE,
  predicted: { test_records: [{ label: "TEST 1", before: { Stage__c: "Pledged" }, after: { Stage__c: "Received" } }], counts: { before: 45, goal: 45, knock_on: 0 } },
  undo: { level: "backup_only", cannot_undo: ["Rollups recalculate twice."] },
  // 7b.1 s9: the three requests' order (Deploy and count, Start, Check results), runContract's own list.
  steps: contract.logicDataopSteps(LOGIC_CLASS.input).map((code) => ({ code })),
});
// s40b: data runs' shape for the removal page.
const { input: _input, ...REMOVED_CLASS } = LOGIC_CLASS;
const REMOVE_OP = { kind: "remove_class", object: "Gift__c", object_label: "Gift", class: REMOVED_CLASS };
const REMOVE = () => ({
  page: "remove_temp_code", project_code: "demo-x1y", headline: "REMOVES GiftStageFixBatch", client: "demo", orgs: [DATAOP().orgs[0]],
  problem: { label: "P4", sentence: "A stopped logic run left its class in production." }, side_effects: "None on records.",
  operation: REMOVE_OP, temp_code: { removal_test: TEMP_CODE.removal_test }, removal_of: { request_id: REQ_ID, run_tag: "demo-x1y-s5-cd34" },
  steps: ["find_kept_class", "validate_removal", "type_count", "remove_class", "delete_id_file", "confirm_gone", "save_results"].map((code) => ({ code })),
});

test("queue (s40): a logic data operation and a removal page reach the database unchanged", async () => {
  for (const r of [LOGIC(), REMOVE()]) {
    const { out, db } = await run(m.queueSwitchboardRunRequestTool, { request: r });
    assert.deepEqual(out, { ok: true });
    assert.equal(db.calls[0][0], "switchboard_queue_run_request");
    assert.deepEqual(db.calls[0][1].p_request.operation, r.page === "remove_temp_code" ? REMOVE_OP : LOGIC_OP);
  }
});

test("queue (s40): runContract refuses a logic run by Ids, a code review of another commit, and a removal page for an update, before the database", async () => {
  // 7b.1 s6 (contract 7): ids with class.input search, and a file, are refused; ids with input ids reach the database.
  let db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), operation: { ...LOGIC_OP, class: { ...LOGIC_CLASS, input: "search" } },
    selected_by: { kind: "ids", text: "x", ids: ["a0B000000000001"] } } }, /with operation\.class\.input search the class finds its records by its own query, so select by soql/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), selected_by: { kind: "file", text: "x" } } }, /a logic run selects by soql or ids, never a file/);
  assert.equal(db.calls.length, 0);
  assert.equal((await run(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), selected_by: { kind: "ids", text: "x", ids: ["a0B000000000001"] } } })).db.calls.length, 1);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), batch_size: { size: 500, why: "w" } } }, /Fix batch_size: \{size \(a whole number 1 to 200\)/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), code_review: { review_id: REVIEW_ID, commit: "8b1e07d4c2a95f36" } } },
    /Fix code_review\.commit: it is 8b1e07d, but operation\.class\.commit is 4f9c2ab/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), page: "undo", undo_of: { run_tag: "x" } } }, /a logic run has no undo page/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...REMOVE(), operation: DATAOP().operation } },
    /only a logic run that left its code has one/);
  assert.equal(db.calls.length, 0);
  // s40b: a field edit's reason, and removal_of's id in capitals, are the page's rules, before the database.
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...REMOVE(), removal_of: { request_id: REQ_ID.toUpperCase(), run_tag: "x" } } }, /Add removal_of/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), temp_code: { ...TEMP_CODE, removal_test: "GiftStageFixBatchTest" } } },
    /not the class's own test_class/);
  assert.equal(db.calls.length, 0);
});

test("tiers and declared tables", () => {
  assert.equal(m.queueSwitchboardRunRequestTool.tier, 2);
  assert.equal(m.correctSwitchboardRunRequestTool.tier, 2);
  assert.equal(m.issueSwitchboardRunLinkTool.tier, 2);
  assert.equal(m.recordSwitchboardCodeReviewTool.tier, 2);
  assert.ok(m.queueSwitchboardRunRequestTool.tables.writes.includes("switchboard_run_samples"));
});

test("queue: a good request reaches switchboard_queue_run_request unchanged, pre_check_request_id included", async () => {
  const r = { ...DATAOP(), pre_check_request_id: PRE_ID.toUpperCase() };
  const { out, db } = await run(m.queueSwitchboardRunRequestTool, { request: r });
  assert.deepEqual(out, { ok: true });
  // s50b: the pre-check is read first, for its rehearsal sandbox; then the one database call.
  assert.deepEqual(db.calls[0], ["read", "switchboard_run_requests"]);
  assert.equal(rpcs(db).length, 1);
  assert.equal(rpcs(db)[0][0], "switchboard_queue_run_request");
  assert.equal(rpcs(db)[0][1].p_request.pre_check_request_id, PRE_ID);
  assert.ok(!("evidence" in rpcs(db)[0][1].p_request) && !("sample" in rpcs(db)[0][1].p_request));
});

test("s50b (question a): a data operation names its pre-check's rehearsal sandbox; another one, or none, is refused", async () => {
  const pre = { request: { orgs: [DATAOP().orgs[0], { alias: "demo-sb", org_type: "sandbox", role: "rehearsal" }] } };
  const ok = fakeDb(undefined, pre);
  await m.queueSwitchboardRunRequestTool.handler({ request: { ...DATAOP(), pre_check_request_id: PRE_ID } }, { db: ok });
  assert.equal(rpcs(ok).length, 1);
  const other = fakeDb(undefined, pre);
  const r = { ...DATAOP(), pre_check_request_id: PRE_ID, orgs: [DATAOP().orgs[0], { alias: "demo-sb2", org_type: "sandbox", role: "rehearsal" }] };
  await assert.rejects(m.queueSwitchboardRunRequestTool.handler({ request: r }, { db: other }),
    /Fix orgs: the rehearsal sandbox is demo-sb2, but its pre-check rehearsed on demo-sb; name demo-sb/);
  assert.equal(rpcs(other).length, 0);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), orgs: [DATAOP().orgs[0]] } },
    /Add the rehearsal sandbox to orgs \(role rehearsal, org_type sandbox\), the one its pre-check named/);
});

test("s50b (cold review): a data operation with no rehearsal sandbox, or another one than its pre-check's, can't be corrected into one", async () => {
  const changed = { reason: "Clearer words.", items: [{ what: "Headline", old: "a", new: "b" }] };
  const old = { ...DATAOP(), orgs: [DATAOP().orgs[0]] };
  const db = fakeDb(undefined, { page: "dataop", base_page: "dataop", request: old });
  await assert.rejects(m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording", request: { ...old, headline: "NEW" }, changed }, { db }),
    /this data operation names no rehearsal sandbox, which its rerun needs; only an edit that runs the rehearsal again .* may add its pre-check's one to orgs, or queue the data operation again/);
  assert.equal(rpcs(db).length, 0);
  const pre = { page: "dataop", base_page: "dataop", request: { orgs: [DATAOP().orgs[0], { alias: "demo-sb", org_type: "sandbox", role: "rehearsal" }] } };
  const other = { ...DATAOP(), pre_check_request_id: PRE_ID, orgs: [DATAOP().orgs[0], { alias: "demo-sb2", org_type: "sandbox", role: "rehearsal" }] };
  await assert.rejects(m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording", request: other, changed }, { db: fakeDb(undefined, pre) }),
    /Fix orgs: the rehearsal sandbox is demo-sb2, but its pre-check rehearsed on demo-sb/);
});

test("s51c (data runs' s48h): correct refuses a field edit on a delete before the database; an update's field edit still reaches it", async () => {
  const changed = { reason: "A field was wrong.", items: [{ what: "Field", old: "A__c", new: "B__c" }] };
  const del = { ...DATAOP(), operation: { kind: "delete", object: "Gift__c" }, undo: { level: "backup_only", cannot_undo: ["x."] },
    steps: ["login_can_change", "save_backup", "create_test", "rehearse_operation", "delete_test"].map((code) => ({ code })) };
  const db = fakeDb(undefined, { page: "dataop", base_page: "dataop", request: del });
  const err = await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "field", request: del, changed }, { db }).catch((e) => e);
  assert.match(err.message, /refused before the database \(1 problem\): A field edit doesn't apply to a delete: a delete changes no fields, so there is nothing to correct\. No link was issued\.$/);
  assert.equal(rpcs(db).length, 0);
  const own = DATAOP();
  const r = { ...own, operation: { ...own.operation, values: { one: { fields: { Appeal__c: "Spring" } } } }, steps: ["login_can_change", "save_backup", "create_test", "rehearse_operation", "rehearse_undo", "delete_test"].map((code) => ({ code })) };
  // As the other correction tests: a row with no stored request, so the made-up manifests fit the stored one.
  const ok = fakeDb();
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "field", request: r, changed }, { db: ok });
  assert.equal(rpcs(ok)[0][0], "switchboard_correct_run_request");
});

test("s51 (6.pg2c): an undelete and a delete's undo are refused before the database, in their own words", async () => {
  let db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), operation: { kind: "undelete", object: "Gift__c" } } },
    /An undelete is no longer offered: a restore is done by hand in the Salesforce Recycle Bin, and the delete's full backup is on your PC\./);
  assert.equal(rpcs(db).length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), page: "undo", operation: { kind: "delete", object: "Gift__c" }, undo_of: { run_tag: "x" } } },
    /A delete has no undo run: a restore is done by hand/);
  assert.equal(rpcs(db).length, 0);
});

test("s50b (question b): a correction returning to a pre-check carries no rerun_manifest", async () => {
  const changed = { reason: "Wrong value.", items: [{ what: "Value", old: "Spring", new: "Summer" }] };
  const own = { ...DATAOP(), page: "precheck", steps: contract.precheckCodes(DATAOP()).map((code) => ({ code })) };
  const r = { ...own, steps: ["create_test", "rehearse_operation", "rehearse_undo", "delete_test"].map((code) => ({ code })) };
  const stored = { ...r, page: "correction" };
  const bad = { ...r, manifest: manifestOf(stored), base_manifest: manifestOf(own), rerun_manifest: rerunOf(own) };
  await assert.rejects(m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "value", request: bad, changed },
    { db: fakeDb(undefined, { page: "precheck", base_page: "precheck", request: own }) }),
  /Leave rerun_manifest out: this correction returns to a precheck page, which has no rerun/);
});

test("queue: runContract's rules refuse first, naming each problem; the database is never called", async () => {
  const r = DATAOP();
  delete r.side_effects;
  r.problem = { label: "P1" };
  const db = await refusal(m.queueSwitchboardRunRequestTool, { request: r }, /refused before the database \(2 problems\): .*Add the problem.*Add side_effects/);
  assert.equal(db.calls.length, 0);
  const bad = { ...DATAOP(), steps: [{ code: "count_listed" }] };
  await refusal(m.queueSwitchboardRunRequestTool, { request: bad }, /count_listed doesn't belong on a dataop page/);
});

test("queue (s28): pretend and allows pass through to the database unchanged; undo_of.request_id is lower-cased", async () => {
  const allows = {
    mode: "frozen", kinds: [{ kind: "edited gift", limit: 1, reason: "r" }],
    integrations: { allowed: false, reason: "paused" }, failure_tolerance: { rows: 0, reason: "all or none" },
  };
  const r = { ...DATAOP(), simulation: true, pretend: { scenario: "count_ok" }, allows };
  const { db } = await run(m.queueSwitchboardRunRequestTool, { request: r });
  assert.deepEqual(db.calls[0][1].p_request.pretend, { scenario: "count_ok" });
  assert.deepEqual(db.calls[0][1].p_request.allows, allows);
  const undo = { ...DATAOP(), page: "undo", rehearsal: undefined, counts: { expected: 45, undo_up_to: 45 }, steps: [{ code: "skip_edited" }, { code: "write" }],
    undo_of: { run_tag: "demo-x1y-s1-ab12", request_id: PRE_ID.toUpperCase() } };
  const u = await run(m.queueSwitchboardRunRequestTool, { request: undo });
  assert.equal(u.db.calls[0][1].p_request.undo_of.request_id, PRE_ID);
});

test("queue (s28): runContract refuses a bad pretend, a bad allows, an Id list with no records query, and request_id off an undo", async () => {
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), simulation: true, pretend: true } }, /Fix pretend: \{"scenario"/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), pretend: { scenario: "ok" } } }, /Fix pretend: it needs simulation true/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), allows: { mode: "still" } } }, /Fix allows.mode/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), selected_by: { kind: "ids", text: "t" } } }, /Add selected_by\.ids or selected_by\.ids_file/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), undo_of: { run_tag: "x", request_id: PRE_ID } } }, /only an undo names/);
  // 7b.1 s6 (contract 8): every undo names the request it undoes.
  const undo = { ...DATAOP(), page: "undo", rehearsal: undefined, counts: { expected: 45, undo_up_to: 45 }, steps: [{ code: "skip_edited" }, { code: "write" }] };
  const db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...undo, undo_of: { run_tag: "x" } } },
    /Add undo_of\.request_id: the data operation request this undoes, a lower-case uuid; every undo names it\./);
  assert.equal(db.calls.length, 0);
  assert.equal((await run(m.queueSwitchboardRunRequestTool, { request: { ...undo, undo_of: { run_tag: "x", request_id: PRE_ID } } })).db.calls.length, 1);
});

// s30: a check page, and a filter data operation (16.2).
const CHECK = (interrupted = {}) => ({ ...DATAOP(), page: "check", rehearsal: undefined, orgs: [DATAOP().orgs[0]],
  interrupted: { run_tag: "demo-x1y-s5-cd34", at: "2026-11-23T10:00:00Z", where: "Write, after about 20 of 45.", ...interrupted },
  steps: [{ code: "job_state" }, { code: "compare_records" }, { code: "find_temp_code" }] });
// 7b.1 s6 (contract 1): selected by diagnosis's own WHERE clause.
const SOQL_OP = (where = "Status__c = 'Open' OR Account.Type = 'Donor'") => ({ ...DATAOP(), selected_by: { kind: "soql", text: "Open gifts.", where } });

test("queue (s30, O23): interrupted.request_id is lower-cased on a check page; runContract refuses it malformed or off a check", async () => {
  const { db } = await run(m.queueSwitchboardRunRequestTool, { request: CHECK({ request_id: ` ${PRE_ID.toUpperCase()} ` }) });
  assert.equal(db.calls[0][1].p_request.interrupted.request_id, PRE_ID);
  const none = await run(m.queueSwitchboardRunRequestTool, { request: CHECK() });
  assert.ok(!("request_id" in none.db.calls[0][1].p_request.interrupted));
  const bad = await refusal(m.queueSwitchboardRunRequestTool, { request: CHECK({ request_id: "not-a-uuid" }) }, /Fix interrupted\.request_id: .*a lower-case uuid/);
  assert.equal(bad.calls.length, 0);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), interrupted: { run_tag: "x", request_id: PRE_ID } } }, /only a check names/);
});

test("record review (hub m80): the result asks the chat to post `review <id> recorded` alone, the id in lower case", async () => {
  const id = REVIEW_ID.toUpperCase();
  const { out } = await run(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: REVIEW() },
    fakeDb({ data: { review_id: id, commit: "4f9c2ab", superseded: 0 }, error: null }));
  assert.equal(out.review_id, id);
  assert.equal(out.next_step, `Post this line alone in the chat, exactly, so the desktop helper sends the diff: review ${REVIEW_ID.toLowerCase()} recorded`);
  assert.ok(out.next_step.endsWith(`review ${REVIEW_ID.toLowerCase()} recorded`));
});

// s36b (O24): the delete sandbox test data page, as runContract and 259 take it.
const DELETE_PAGE = (testDataOf = {}) => ({
  page: "delete_test_data", project_code: "cd_fixc-q8d", run_tag: "cd_fixc-q8d-s9-ab12", headline: "DELETE TEST DATA",
  problem: { label: "P1a", sentence: "The rehearsal kept its TEST records." }, side_effects: "None.",
  orgs: [{ alias: "test-sb", org_type: "sandbox", role: "target" }], operation: { kind: "delete", object: "Gift__c", object_label: "Gift" },
  counts: { expected: 7, by_object: [{ object: "Gift__c", count: 7 }] }, test_data_of: { request_id: PRE_ID, run_tag: "cd_fixc-q8d-s3-ef56", ...testDataOf },
  steps: ["find_kept_test", "type_count", "delete_kept_test", "confirm_gone"].map((code) => ({ code })),
});

test("queue (s36b, O24): test_data_of.request_id is lower-cased before the page's rules and 259, which refuse capitals", async () => {
  const { db } = await run(m.queueSwitchboardRunRequestTool, { request: DELETE_PAGE({ request_id: ` ${PRE_ID.toUpperCase()} ` }) });
  assert.equal(db.calls[0][0], "switchboard_queue_run_request");
  assert.equal(db.calls[0][1].p_request.test_data_of.request_id, PRE_ID);
  // A delete page with a production org never reaches the database.
  const prod = await refusal(m.queueSwitchboardRunRequestTool,
    { request: { ...DELETE_PAGE(), orgs: [{ alias: "test-prod", org_type: "production", role: "target" }] } }, /a delete page runs on one sandbox only/);
  assert.equal(prod.calls.length, 0);
  // keep_test_records on a pre-check goes through (the tool lists switchboard_actions, which 259's queue reads).
  assert.ok(m.queueSwitchboardRunRequestTool.tables.reads.includes("switchboard_actions"));
});

test("correct (s36b): an echoed test_data_of.request_id in capitals is lower-cased before the database", async () => {
  const changed = { reason: "r", items: [{ what: "w", old: "o", new: "n" }] };
  const db = fakeDb({ data: { ok: true }, error: null }, { page: "delete_test_data", base_page: "delete_test_data" });
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording",
    request: DELETE_PAGE({ request_id: PRE_ID.toUpperCase() }), changed }, { db });
  assert.equal(rpcs(db)[0][1].p_request.test_data_of.request_id, PRE_ID);
});

// s37 (O29, O27): an insert whose rows come from a file of rows on the PC, with the file's SHA-256.
const SHA = "0123456789abcdef".repeat(4);
// 2.rp1 s29b (revision 25): an insert carries no rehearsal block.
const NO_REHEARSAL = ({ rehearsal: _h, ...r }) => r;
const BY_FILE = () => ({ ...NO_REHEARSAL(DATAOP()), operation: { kind: "insert", object: "Gift__c", file: "gifts.csv", file_sha256: SHA, match_field: "Import_Ref__c" },
  selected_by: { kind: "file", text: "The 45 rows in gifts.csv." }, details: {} });

test("queue (2.rp1 s29b, revision 25): an insert with a rehearsal block is refused before the database", async () => {
  const db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...BY_FILE(), rehearsal: DATAOP().rehearsal } },
    /Leave rehearsal out: an insert or an upsert carries no rehearsal block\./);
  assert.equal(db.calls.length, 0);
});

test("queue (s37, O29/O27): a file selection with its hash reaches the database unchanged, with no records query", async () => {
  const { db } = await run(m.queueSwitchboardRunRequestTool, { request: BY_FILE() });
  assert.equal(rpcs(db).length, 1);
  assert.deepEqual(rpcs(db)[0][1].p_request.selected_by, { kind: "file", text: "The 45 rows in gifts.csv." });
  assert.equal(rpcs(db)[0][1].p_request.operation.file_sha256, SHA);
});

test("queue (s37): a file on an update, and a hash in any other shape, are refused before the database, naming the fix", async () => {
  // 7b.1 s6 (contract 2): an update selects by file only with values.per_row; a delete never.
  const onUpdate = { ...BY_FILE(), operation: DATAOP().operation };
  let db = await refusal(m.queueSwitchboardRunRequestTool, { request: onUpdate }, /Fix operation\.values: an update selected by a file uses per_row\./);
  assert.equal(db.calls.length, 0);
  const perRow = { ...BY_FILE(), operation: { kind: "update", object: "Gift__c", values: { per_row: { file: "rows.csv", columns: ["Id", "Campaign__c"], sha256: SHA } } } };
  assert.equal((await run(m.queueSwitchboardRunRequestTool, { request: perRow })).db.calls.length, 1);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...BY_FILE(), operation: { kind: "delete", object: "Gift__c" }, undo: { level: "backup_only", cannot_undo: ["x."] } } },
    /Fix selected_by\.kind: a file of rows selects only for an insert, upsert, update \(values\.per_row\) or multi; a delete picks records that exist, so use soql or ids\./);
  assert.equal(db.calls.length, 0);
  const bad = BY_FILE();
  bad.operation.file_sha256 = SHA.toUpperCase();
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: bad }, /Fix operation\.file_sha256: 64 lower-case hex characters/);
  assert.equal(db.calls.length, 0);
  const none = BY_FILE();
  delete none.operation.file_sha256;
  await refusal(m.queueSwitchboardRunRequestTool, { request: none }, /Add operation\.file_sha256: 64 lower-case hex characters/);
});

test("correct (s37): a file edit's new hash is checked by the page's rules before the database", async () => {
  const r = BY_FILE();
  r.operation.file_sha256 = "abc";
  const changed = { reason: "Diagnosis fixed two rows.", items: [{ what: "operation.file", old: "gifts.csv", new: "gifts-v2.csv" }] };
  const db = fakeDb();
  await assert.rejects(m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "file", request: r, changed }, { db }),
    /Fix operation\.file_sha256/);
  assert.equal(rpcs(db).length, 0);
});

test("queue (7b.1 s6, contract 1): any WHERE of diagnosis's own reaches the database; the old filter, and a WHERE with its own clauses, are refused first", async () => {
  const ok = await run(m.queueSwitchboardRunRequestTool, { request: SOQL_OP() });
  assert.equal(ok.db.calls[0][0], "switchboard_queue_run_request");
  assert.equal(ok.db.calls[0][1].p_request.selected_by.where, "Status__c = 'Open' OR Account.Type = 'Donor'");
  let db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), selected_by: { kind: "filter", text: "t" } } }, /the structured filter is gone/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: SOQL_OP("A__c = 1 LIMIT 10") }, /no SELECT, FROM, LIMIT, ORDER BY, OFFSET, GROUP BY, HAVING, FOR UPDATE, FOR VIEW, FOR REFERENCE, UPDATE TRACKING, UPDATE VIEWSTAT or WITH of its own \(it has LIMIT\)/);
  assert.equal(db.calls.length, 0);
  // 2.rp1 item 7: the words after the WHERE that the old check let through.
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: SOQL_OP("A__c = 1 WITH SECURITY_ENFORCED") }, /\(it has WITH\)/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: SOQL_OP("A__c = 1 OFFSET 5") }, /\(it has OFFSET\)/);
  assert.equal(db.calls.length, 0);
  await refusal(m.queueSwitchboardRunRequestTool, { request: SOQL_OP("x".repeat(90_001)) }, /at most 90,000 characters \(it has 90,001\)/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...SOQL_OP(), check: { mode: "separate", query: "Id = 1", reason: "r" } } }, /Fix check: \{mode: read_back\}/);
});

test("correct (s30): an echoed undo_of or interrupted request_id in capitals is lower-cased before the database", async () => {
  const changed = { reason: "r", items: [{ what: "w", old: "o", new: "n" }] };
  const db = fakeDb({ data: { ok: true }, error: null }, { page: "check", base_page: "check" });
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording",
    request: CHECK({ request_id: PRE_ID.toUpperCase() }), changed }, { db });
  assert.equal(rpcs(db)[0][1].p_request.interrupted.request_id, PRE_ID);
});

test("queue: the chat never supplies evidence or a sample; pre_check_request_id only on a data operation, a uuid", async () => {
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), evidence: [] } }, /leave evidence out/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), sample: {} } }, /leave the sample out/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), page: "precheck", pre_check_request_id: PRE_ID } }, /only a data operation/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), pre_check_request_id: "nope" } }, /pre_check_request_id` must be a UUID/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), page: "correction" } }, /correct_switchboard_run_request/);
  await refusal(m.queueSwitchboardRunRequestTool, {}, /`request` must be the run request object/);
});

test("the database's refusal comes back word for word; an operational error is not called a refusal", async () => {
  const message = "switchboard_queue_run_request: the data operation differs from what its pre-check checked: the field. Queue it as the pre-check checked it, or run a new pre-check. No link was issued.";
  for (const code of ["23514", "55000", "P0002", "28000", "22023", "22P02"]) {
    const db = fakeDb({ data: null, error: { code, message } });
    await assert.rejects(m.queueSwitchboardRunRequestTool.handler({ request: DATAOP() }, { db }),
      (e) => e.message === `queue_switchboard_run_request: refused: ${message}`);
  }
  const db = fakeDb({ data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } });
  await assert.rejects(m.queueSwitchboardRunRequestTool.handler({ request: DATAOP() }, { db }), (e) => !/refused/.test(e.message) && /57014/.test(e.message));
});

test("correct: the page's correction rules run first (steps within what the edit reruns), then the database", async () => {
  const changed = { reason: "Wrong value.", items: [{ what: "Value", old: "Spring", new: "Summer" }] };
  const r = { ...DATAOP(), operation: { ...DATAOP().operation, values: { one: { fields: { Campaign__c: "Summer" } } } },
    steps: [{ code: "create_test" }, { code: "rehearse_operation" }, { code: "rehearse_undo" }, { code: "delete_test" }] };
  const { db } = await run(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "value", request: r, changed });
  assert.deepEqual(rpcs(db)[0], ["switchboard_correct_run_request", { p_request_id: REQ_ID, p_edit_kind: "value", p_request: r, p_changed: changed }]);
  const wrong = { ...r, steps: [{ code: "count_listed" }] };
  const none = await refusal(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "value", request: wrong, changed },
    /a value edit doesn't run count_listed again/);
  assert.equal(rpcs(none).length, 0);
  // A wording edit keeps the request's own page and steps.
  const w = await run(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "wording", request: { ...DATAOP(), headline: "NEW WORDS" }, changed });
  assert.equal(rpcs(w.db).length, 1);
});

test("correct: the base page's own rules apply: a wording edit while on the correction page; an undo's counts", async () => {
  const changed = { reason: "Clearer words.", items: [{ what: "Headline", old: "a", new: "b" }] };
  // The request is on its correction page (reruns waiting); Claude echoes page: correction.
  const onCorrection = fakeDb(undefined, { page: "correction", base_page: "dataop" });
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording",
    request: { ...DATAOP(), page: "correction", headline: "NEW WORDS" }, changed }, { db: onCorrection });
  assert.equal(rpcs(onCorrection).length, 1);
  // An undo of an upsert: its counts are the undo's (up to N), never the upsert's update + create sum.
  const undo = { ...DATAOP(), page: "undo", operation: { kind: "upsert", object: "Gift__c", external_id: "Ext__c" },
    undo_of: { run_tag: "demo-x1y-s5-ab12", request_id: PRE_ID }, rehearsal: undefined, counts: { expected: 45, undo_up_to: 45, update: 30, create: 15 },
    steps: [{ code: "create_test" }, { code: "rehearse_operation" }, { code: "rehearse_undo" }, { code: "delete_test" }] };
  const asUndo = fakeDb(undefined, { page: "undo", base_page: "undo" });
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "value", request: undo, changed }, { db: asUndo });
  assert.equal(rpcs(asUndo).length, 1);
  // ...and a data operation's own rules still hold under a correction: an upsert's counts must add up.
  const badUpsert = { ...undo, page: "dataop", counts: { total: 45, update: 10, create: 10 } };
  await assert.rejects(m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "value", request: badUpsert, changed },
    { db: fakeDb() }), /upsert's update and create must add up/);
  // pre_check_request_id echoed in capitals is normalised, as the queue stores it.
  const pre = fakeDb();
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording",
    request: { ...DATAOP(), pre_check_request_id: PRE_ID.toUpperCase() }, changed }, { db: pre });
  assert.equal(rpcs(pre)[0][1].p_request.pre_check_request_id, PRE_ID);
});

test("correct: object and operation need a new request; unknown kinds, a missing reason and evidence are refused", async () => {
  const changed = { reason: "r", items: [{ what: "w", old: "a", new: "b" }] };
  await refusal(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "object", request: DATAOP(), changed }, /needs a new request through diagnosis/);
  await refusal(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "colour", request: DATAOP(), changed }, /edit_kind` must be one of/);
  await refusal(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "wording", request: DATAOP(), changed: { items: changed.items } }, /Add changed.reason/);
  await refusal(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "wording", request: { ...DATAOP(), evidence: [] }, changed }, /no evidence or sample/);
  await refusal(m.correctSwitchboardRunRequestTool, { request_id: "x", edit_kind: "wording", request: DATAOP(), changed }, /request_id` must be a UUID/);
});

test("issue: the link comes back whole; a review link names its review", async () => {
  const link = { link_id: REQ_ID, url: "https://alfred.example/run/" + "a".repeat(64), headline: "H", version: 1 };
  const { out, db } = await run(m.issueSwitchboardRunLinkTool, { request_id: REQ_ID }, fakeDb({ data: link, error: null }));
  assert.deepEqual(out, link);
  assert.deepEqual(db.calls[0], ["switchboard_issue_run_link", { p_request_id: REQ_ID, p_review_id: null, p_resend: false }]);
  const r = await run(m.issueSwitchboardRunLinkTool, { request_id: REQ_ID, review_id: REVIEW_ID });
  assert.equal(r.db.calls[0][1].p_review_id, REVIEW_ID);
  await refusal(m.issueSwitchboardRunLinkTool, { request_id: REQ_ID, review_id: "x" }, /review_id` must be a UUID/);
});

test("2.rp1: resend true issues a resend link; never with review_id, and only true or false", async () => {
  const link = { link_id: REQ_ID, url: "https://alfred.example/run/" + "b".repeat(64), resend: true, fresh_count: 43 };
  const { out, db } = await run(m.issueSwitchboardRunLinkTool, { request_id: REQ_ID, resend: true }, fakeDb({ data: link, error: null }));
  assert.deepEqual(out, link);
  assert.deepEqual(db.calls[0], ["switchboard_issue_run_link", { p_request_id: REQ_ID, p_review_id: null, p_resend: true }]);
  let refused = await refusal(m.issueSwitchboardRunLinkTool, { request_id: REQ_ID, review_id: REVIEW_ID, resend: true }, /a resend link is not a code review link/);
  assert.equal(refused.calls.length, 0);
  refused = await refusal(m.issueSwitchboardRunLinkTool, { request_id: REQ_ID, resend: "yes" }, /`resend` must be true or false/);
  assert.equal(refused.calls.length, 0);
  assert.ok(m.issueSwitchboardRunLinkTool.tables.reads.includes("switchboard_actions"));
});

test("record review: codeReviewProblems first (the full commit, no file text, {path, line}), then the database; Alex's side and the helper's diff refused", async () => {
  const { db } = await run(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: REVIEW() });
  assert.equal(db.calls[0][0], "switchboard_record_code_review");
  const old = { ...REVIEW(), files: [{ path: "classes/A.cls", status: "modified", old_text: "a\nb\n", new_text: "a\nc\n" }] };
  const none = await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: old }, /Leave out files, old_text and new_text/);
  assert.equal(none.calls.length, 0);
  await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: { ...REVIEW(), commit_full: "abc1234" } }, /Add commit_full/);
  const lines = REVIEW();
  lines.notes[0] = { file: "classes/A.cls", start_line: 2, end_line: 2, problem_label: "P1", text: "x" };
  await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: lines }, /notes\[0\]: it needs path and line/);
  await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: { ...REVIEW(), commit: "xyz" } }, /Add commit/);
  await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: { ...REVIEW(), status: "reviewed" } }, /only Alex's answer/);
  await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: { ...REVIEW(), diff: {} } }, /the desktop helper sends it/);
  // s13 (item 5): the repo the helper diffs in is required, 1 to 240 characters; nothing reaches the database.
  const { repo: _r, ...noRepo } = REVIEW();
  assert.equal((await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: noRepo }, /Add repo: the client repo's absolute folder/)).calls.length, 0);
  await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: { ...REVIEW(), repo: "x".repeat(241) } }, /Add repo/);
});

test("s50 (6.pg2b): queue refuses a request with no manifest, or a data operation with no rerun_manifest, carrying the rerun to build it from", async () => {
  let db = await refusal(m.queueSwitchboardRunRequestTool, { request: DATAOP(), noManifest: true }, /Add manifest: run `sb manifest <request\.json>`/);
  assert.equal(db.calls.length, 0);
  const r = DATAOP();
  r.manifest = manifestOf(r);
  const err = await m.queueSwitchboardRunRequestTool.handler({ request: r, noManifest: true }, { db: fakeDb() }).catch((e) => e);
  assert.match(err.message, /Add rerun_manifest:/);
  // s48g: `sb manifest` on the data operation prints both (cold review: a plain pre-check JSON isn't the module's rerun).
  assert.match(err.message, /Run `sb manifest` on the data operation itself: it prints manifest and rerun_manifest; set both on the request as printed\.$/);
  // A pretend request may leave the manifest out (the module builds one).
  db = fakeDb();
  await m.queueSwitchboardRunRequestTool.handler({ request: { ...DATAOP(), simulation: true, pretend: { scenario: "x" } }, noManifest: true }, { db });
  assert.equal(rpcs(db)[0][0], "switchboard_queue_run_request");
});

test("s50 (6.pg2b): correct refuses without the manifests of the request as stored, carrying it and the request it returns to", async () => {
  const changed = { reason: "Wrong value.", items: [{ what: "Value", old: "Spring", new: "Summer" }] };
  const own = DATAOP();
  const db = fakeDb(undefined, { page: "dataop", base_page: "dataop", request: own });
  const r = { ...own, operation: { ...own.operation, values: { one: { fields: { Campaign__c: "Summer" } } } }, steps: ["create_test", "rehearse_operation", "rehearse_undo", "delete_test"].map((code) => ({ code })) };
  const err = await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "value", request: r, changed, noManifest: true }, { db }).catch((e) => e);
  assert.equal(rpcs(db).length, 0);
  assert.match(err.message, /Add manifest:.*Add base_manifest:.*Add rerun_manifest:/);
  const stored = JSON.parse(err.message.match(/request\.json, the request as it will be stored: (\{.*?\}) base\.json/)[1]);
  assert.equal(stored.page, "correction");
  // The module reads the page it returns to from base_page (cold review).
  assert.equal(stored.base_page, "dataop");
  assert.equal(stored.changed.edit_kind, "value");
  assert.deepEqual(stored.base_steps, own.steps);
  const back = JSON.parse(err.message.match(/base\.json, the dataop request it returns to: (\{.*?\}) Save them/)[1]);
  assert.equal(back.page, "dataop");
  assert.deepEqual(back.steps, own.steps);
  assert.match(err.message, /run `sb manifest request\.json --base base\.json` and call again with what it prints as request\.manifest, request\.base_manifest, request\.rerun_manifest\.$/);
  // With them, built from those requests, it reaches the database.
  const ok = { ...r, manifest: manifestOf(stored), base_manifest: manifestOf(back), rerun_manifest: rerunOf(back) };
  const db2 = fakeDb(undefined, { page: "dataop", base_page: "dataop", request: own });
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "value", request: ok, changed }, { db: db2 });
  assert.equal(rpcs(db2)[0][0], "switchboard_correct_run_request");
  // A base_manifest of the correction's steps (not the request's own) is refused.
  const db3 = fakeDb(undefined, { page: "dataop", base_page: "dataop", request: own });
  await assert.rejects(m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "value", request: { ...ok, base_manifest: manifestOf(stored) }, changed }, { db: db3 }),
    /Fix base_manifest: steps must be/);
});

test("s50 (6.pg2b): a wording edit on a correction page keeps the stored base_manifest unless it sends one", async () => {
  const changed = { reason: "Clearer words.", items: [{ what: "Headline", old: "a", new: "b" }] };
  const own = DATAOP();
  // As the test above: the wording edit is checked on its base page's rules, steps included.
  const corr = { ...own, page: "correction", base_steps: own.steps, base_manifest: manifestOf(own) };
  const r = { ...own, page: "correction", headline: "NEW WORDS" };
  r.manifest = manifestOf(r);
  r.rerun_manifest = rerunOf(own);
  const db = fakeDb(undefined, { page: "correction", base_page: "dataop", request: corr });
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording", request: r, changed }, { db });
  assert.equal(rpcs(db)[0][0], "switchboard_correct_run_request");
  // Without a stored one, and none sent: refused.
  const db2 = fakeDb(undefined, { page: "correction", base_page: "dataop", request: { ...corr, base_manifest: undefined } });
  await assert.rejects(m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording", request: r, changed }, { db: db2 }), /Add base_manifest:/);
});
