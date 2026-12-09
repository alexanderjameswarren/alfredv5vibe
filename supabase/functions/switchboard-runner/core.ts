// switchboard-runner's logic, free of Deno and the database so `node --test` can run it. index.ts supplies `Deps`.
// Spec: docs/technical-spec-switchboard2-h8r.md 8.1, and 11 for the helper's pickup and result.

import { createHash, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
// s32 (item e): the check line and the check result's shape, from the pages' one copy of the contract (as mcp's
// tools import it). Pure functions: no client, no network.
import { checkLine, checkResultProblem, classKeptProblem, leftOutProblem, readsProblem, removeResultProblem, rerunRunRow, resendResultProblem } from "../../../src/switchboard/runs/runContract.js";

export const MAX_SQL_CHARS = 512 * 1024;
const MAX_DESCRIPTION = 300;
const MIN_SECRET = 32;
const PROJECT_CODE = /^[a-z0-9_-]{1,40}$/;

export type Statement = { text: string; bare: string };
export type Expected = number | "unknown";
export type Count = { statement: number; action: string; count: number; expected?: Expected; differs: boolean };
export type StatementResult = { command: string; count: number; rows?: unknown[] };
export type RunOutcome = {
  ok: boolean;
  results: StatementResult[];
  error?: string;
  failedAt?: number;
  busy?: boolean;
};
export type Action = {
  id: string;
  user_id: string;
  /** sql, or git (spec 11.3); a row read before kind was selected counts as sql. */
  kind?: string;
  payload: { sql?: string; description?: string; expected?: Expected[]; test?: boolean; [key: string]: unknown };
  fingerprint: string;
  headline: string;
  status: string;
  link_used_at: string | null;
  link_expires_at: string | null;
  project_code: string;
};
export type PickedAction = {
  action_id: string; run_id: string; kind?: string; project_code: string; payload: Record<string, unknown>;
  fingerprint: string; headline: string; chat_url: string | null;
};
/**
 * The kinds the desktop helper runs (spec 10, 11.3-11.6). sf_read since s89e; sf_dataquery since dataop_link-k7d;
 * sf_run (a run page's approval, migration 248) since sb3_runner-r4q s4. 7b.1 C3: sf_dataop and sf_datawrite removed.
 */
export const HELPER_KINDS = ["git", "sf_check", "sb_setup", "sf_read", "sf_dataquery", "sf_run"] as const;
/**
 * 7b.1 C3: the retired kinds. A helper may still name them in its kinds; it is never handed one, and the runner
 * refuses their links.
 */
export const RETIRED_HELPER_KINDS = ["sf_dataop", "sf_datawrite"];
/** What a helper from sb3_runner-r4q s4 asks for; served HELPER_KINDS. */
const R4Q_HELPER_KINDS = ["git", "sf_check", "sb_setup", "sf_read", "sf_dataop", "sf_dataquery", "sf_datawrite", "sf_run"];
/** What a helper from dataop_write-j5w asks for; never handed an sf_run (sb3_runner-r4q s4). */
const J5W_HELPER_KINDS = ["git", "sf_check", "sb_setup", "sf_read", "sf_dataop", "sf_dataquery", "sf_datawrite"];
/** What a helper from dataop_link-k7d asks for. */
const K7D_HELPER_KINDS = ["git", "sf_check", "sb_setup", "sf_read", "sf_dataop", "sf_dataquery"];
/** What a helper from dataops_alfred-d4x asks for; never handed an sf_dataquery (dataop_link-k7d). */
const D4X_HELPER_KINDS = ["git", "sf_check", "sb_setup", "sf_read", "sf_dataop"];
/**
 * The kinds whose picks get the 4-hour limit: a large export takes that long. An sf_run is a run page's pre-check,
 * data operation or undo, so it gets the same. 7b.1 C3: sf_dataop and sf_datawrite removed.
 */
export const LONG_PICK_KINDS = ["sf_dataquery", "sf_run"];
/** What a helper from before dataops_alfred-d4x asks for; still served, never handed a production kind (O3). */
const S89_HELPER_KINDS = ["git", "sf_check", "sb_setup", "sf_read"];
/** What a helper from before s89c asks for; still served, so an older install keeps picking up. */
const OLDER_HELPER_KINDS = ["git", "sf_check", "sb_setup"];
/** Every full set an older helper sends, newest first. Each is served without RETIRED_HELPER_KINDS. */
const OLDER_KIND_SETS = [R4Q_HELPER_KINDS, J5W_HELPER_KINDS, K7D_HELPER_KINDS, D4X_HELPER_KINDS, S89_HELPER_KINDS, OLDER_HELPER_KINDS];
export type Picked = {
  action: { id: string; user_id: string; kind: string; status: string; picked_up_at: string | null; payload?: Record<string, unknown> | null };
  run: { id: string; action_id: string; mode: string; finished_at: string | null; result?: Record<string, unknown> | null } | null;
};
export type Deps = {
  queueSecret: string;
  /** The desktop helper's key, SWITCHBOARD_PICKUP_KEY. Separate from the queue key. */
  pickupKey: string;
  userId: string;
  /**
   * switchboard_pickup_git, with the service role: git only, for a helper that asks for no other kind. `pickupId`
   * (sb3_runner-r4q r4, migration 247) is passed only when the helper sent one: a repeat returns the same action.
   */
  pickupGit(userId: string, pickupId?: string): Promise<PickedAction | null>;
  /**
   * switchboard_pickup_helper, with the service role. `kinds` is passed only for a helper that runs a production kind;
   * without it the function serves today's four and never hands one out (O3). `pickupId` as for pickupGit.
   */
  pickupHelper(userId: string, kinds?: string[], pickupId?: string): Promise<PickedAction | null>;
  /**
   * The pending route's rows (r4): the user's helper-kind actions ready and not picked up (consumed, or queued needing
   * no click), and those picked up and still waiting for a result, each with its open real run if any. Read-only.
   */
  pendingActions(userId: string): Promise<{
    unpicked: { id: string; kind: string; project_code: string; status: string; link_used_at: string | null; created_at: string }[];
    picked: { id: string; kind: string; project_code: string; picked_up_at: string; run_id: string | null }[];
  }>;
  /**
   * Helper-kind actions still consumed with their open real run if any: picked before `before`, or for a
   * LONG_PICK_KINDS action (an sf_dataquery or sf_run, which may take hours) before `dataopBefore`.
   */
  stalePicks(userId: string, before: string, dataopBefore: string): Promise<{ action_id: string; run_id: string | null }[]>;
  /** s6 (M): helper-kind actions whose run row the pickup functions closed with failure_reason expired_not_picked_up
   *  (247, 248) at or after `since`. Read-only. */
  expiredSince(userId: string, since: string): Promise<{ action_id: string; kind: string; project_code: string }[]>;
  findPicked(actionId: string, runId: string): Promise<Picked | null>;
  finishRun(runId: string, fields: Record<string, unknown>): Promise<void>;
  insertAction(row: Record<string, unknown>): Promise<{ id: string }>;
  authUser(jwt: string): Promise<string | null>;
  findByLinkHash(hash: string, userId: string): Promise<Action | null>;
  /** Whether the action's latest dry run was clean. */
  hasCleanDryRun(actionId: string): Promise<boolean>;
  latestDryRun(actionId: string): Promise<{ id: string; result: Record<string, unknown> | null } | null>;
  noteCancelled(runId: string, result: Record<string, unknown>): Promise<void>;
  consume(jwt: string, token: string, fingerprint: string): Promise<unknown>;
  runSql(statements: Statement[], commit: boolean): Promise<RunOutcome>;
  recordRun(run: Record<string, unknown>): Promise<string>;
  setStatus(id: string, status: string): Promise<void>;
  conformance(): Promise<string>;
  /** switchboard_stakes (s86ac): change or none; null when the function is missing or fails. */
  stakes(kind: string, payload: Record<string, unknown>): Promise<"change" | "none" | null>;
  /** switchboard_settings.sf_reads_enabled for the user; false when there is no row (s89e). */
  sfReadsEnabled(userId: string): Promise<boolean>;
  /** switchboard_sf_results rows, one insert (all or none); conflict true when one is already stored (265: per query). */
  insertSfResult(row: Record<string, unknown> | Record<string, unknown>[]): Promise<{ conflict: boolean }>;
  /** switchboard_sf_read_log rows, one insert. Never rows. */
  logSfRead(row: Record<string, unknown> | Record<string, unknown>[]): Promise<void>;
  /** 265 (O48): how many of an action's queries ran, from its read log's ran rows. */
  sfQueriesRan(actionId: string): Promise<number>;
  /** sb3_runner-r4q s4: the user's switchboard_run_links row by id, every column but token_hash; null when missing. */
  runLink(linkId: string, userId: string): Promise<Record<string, unknown> | null>;
  /** The user's switchboard_run_requests row by id, whole; null when missing. */
  runRequest(requestId: string, userId: string): Promise<Record<string, unknown> | null>;
  /** switchboard_store_run_sample (250), with the service role. Throws when refused. */
  storeRunSample(requestId: string, sample: Record<string, unknown>): Promise<unknown>;
  /** switchboard_record_run_evidence (251), with the service role. A repeat returns already: true. Throws when refused. */
  recordRunEvidence(runId: string): Promise<Record<string, unknown>>;
  /** switchboard_drop_run_sample (250), with the service role: how many were deleted (0 or 1). */
  dropRunSample(requestId: string): Promise<number>;
  /** switchboard_record_run_outcome (254), with the service role. A repeat returns already: true. Throws when refused. */
  recordRunOutcome(runId: string, outcome: Record<string, unknown>): Promise<Record<string, unknown>>;
  /** s36b: switchboard_record_kept_test_records (259; per object since 2.rp1 M2b), with the service role. A repeat returns already: true. */
  recordKeptTestRecords(runId: string): Promise<Record<string, unknown>>;
  // These throw an Error whose `code` is the database's SQLSTATE when it refused (see FINAL_SQLSTATES).
  /** sb3_runpages-w4p: wait between tries of a refused report's outcome; setTimeout when not given (tests fake it). */
  wait?(ms: number): Promise<void>;
  /**
   * 7b.1 s9 (contract 11): the user's open code reviews with a full commit and no diff yet. Read-only. s13 (item 5):
   * each with its repo; a review recorded before repo was required, with none, is left out (s13 Q5).
   */
  codeDiffsPending?(userId: string): Promise<{ review_id: string; repo: string; commit: string }[]>;
  /** 7b.1 s9: switchboard_record_code_diff, with the service role. Throws when refused (its SQLSTATE as `code`). */
  recordCodeDiff?(userId: string, diff: Record<string, unknown>): Promise<Record<string, unknown>>;
  /**
   * 7b.1 s13 (item 3): switchboard_refresh_still_left, with the service role, after a Check results run has finished:
   * the logic request's still_left again, counting what it removed. Returns {refreshed, request_id, still_left}.
   */
  refreshStillLeft?(runId: string): Promise<Record<string, unknown>>;
};

/** The preview's stakes field, or nothing. A runner deployed before the migration never fails a preview on it. */
async function stakesOf(action: Action, deps: Deps): Promise<{ stakes?: "change" | "none" }> {
  try {
    const stakes = await deps.stakes(action.kind ?? "sql", action.payload ?? {});
    return stakes === "change" || stakes === "none" ? { stakes } : {};
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// statements
// ---------------------------------------------------------------------------

/**
 * Split on top-level `;`. `text` is the statement as written, `bare` has comments gone and strings and dollar bodies
 * emptied, so that classifying a statement never reads the words inside a string.
 */
export function splitStatements(sql: string): Statement[] {
  const out: Statement[] = [];
  let text = "";
  let bare = "";
  const flush = () => {
    if (bare.trim()) out.push({ text: text.trim(), bare: bare.trim().replace(/\s+/g, " ") });
    text = "";
    bare = "";
  };
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    const next = sql[i + 1];
    if (c === "-" && next === "-") {
      const end = sql.indexOf("\n", i);
      i = end < 0 ? sql.length : end;
    } else if (c === "/" && next === "*") {
      let depth = 1;
      i += 2;
      while (i < sql.length && depth) {
        if (sql.startsWith("/*", i)) (depth++, i += 2);
        else if (sql.startsWith("*/", i)) (depth--, i += 2);
        else i++;
      }
      bare += " ";
    } else if (c === "'") {
      const escapes = /(^|[^\w$])[eE]$/.test(sql.slice(Math.max(0, i - 2), i));
      let j = i + 1;
      while (j < sql.length) {
        if (escapes && sql[j] === "\\") j += 2;
        else if (sql[j] === "'" && sql[j + 1] === "'") j += 2;
        else if (sql[j] === "'") break;
        else j++;
      }
      text += sql.slice(i, j + 1);
      bare += "''";
      i = j + 1;
    } else if (c === '"') {
      let j = i + 1;
      while (j < sql.length && !(sql[j] === '"' && sql[j + 1] !== '"')) j += sql[j] === '"' ? 2 : 1;
      text += sql.slice(i, j + 1);
      bare += sql.slice(i, j + 1);
      i = j + 1;
    } else if (c === "$" && !/[\w$]/.test(sql[i - 1] ?? "")) {
      const tag = /^\$[A-Za-z_]?\w*\$/.exec(sql.slice(i, i + 80))?.[0];
      if (tag) {
        const end = sql.indexOf(tag, i + tag.length);
        const stop = end < 0 ? sql.length : end + tag.length;
        text += sql.slice(i, stop);
        bare += "$$$$";
        i = stop;
      } else {
        text += c;
        bare += c;
        i++;
      }
    } else if (c === ";") {
      flush();
      i++;
    } else {
      text += c;
      bare += c;
      i++;
    }
  }
  flush();
  return out;
}

const NAME = String.raw`((?:"[^"]+"|[\w$]+)(?:\.(?:"[^"]+"|[\w$]+))?)`;
const IF_EXISTS = String.raw`(?:if (?:not )?exists )?`;
const shortName = (n: string) => n.replace(/"/g, "").replace(/^public\./i, "");
const ACTIONS: [RegExp, (name: string) => string][] = [
  [new RegExp(`^delete from (?:only )?${NAME}`, "i"), (n) => `deletes rows from ${n}`],
  [new RegExp(`^update (?:only )?${NAME}`, "i"), (n) => `updates rows in ${n}`],
  [new RegExp(`^insert into ${NAME}`, "i"), (n) => `inserts rows into ${n}`],
  [new RegExp(`^truncate (?:table )?(?:only )?${NAME}`, "i"), (n) => `empties table ${n}`],
  [new RegExp(`^create (?:unlogged |temp |temporary )?table ${IF_EXISTS}${NAME}`, "i"), (n) => `creates table ${n}`],
  [new RegExp(`^alter table ${IF_EXISTS}(?:only )?${NAME}`, "i"), (n) => `alters table ${n}`],
  [new RegExp(`^drop table ${IF_EXISTS}${NAME}`, "i"), (n) => `drops table ${n}`],
  [new RegExp(`^create (?:or replace )?function ${NAME}`, "i"), (n) => `creates function ${n}`],
  [new RegExp(`^drop function ${IF_EXISTS}${NAME}`, "i"), (n) => `drops function ${n}`],
  [new RegExp(`^create (?:or replace )?view ${NAME}`, "i"), (n) => `creates view ${n}`],
  [new RegExp(`^drop view ${IF_EXISTS}${NAME}`, "i"), (n) => `drops view ${n}`],
];
const READ_ONLY = /^(select|show|explain|values|table)\b/i;
// Words that take a bracket but call nothing, then built-ins that only compute. Any other call may write, and so
// does any schema-qualified one, since a qualified name can be Alfred's own function with a built-in's name.
const NOT_A_WRITING_CALL = new Set(`
  all and any as array between by case cast date decimal distinct else except exists explain filter from group having
  ilike in intersect interval is join lateral like limit not numeric offset on or order over partition row select
  table then time timestamp timestamptz union using values varchar char when where with within
  abs age array_agg array_length avg bool_and bool_or btrim ceil ceiling char_length coalesce concat concat_ws count
  current_timestamp date_part date_trunc dense_rank extract first_value floor format generate_series greatest json_agg
  json_build_array json_build_object json_object_agg jsonb_agg jsonb_array_elements jsonb_array_elements_text
  jsonb_array_length jsonb_build_array jsonb_build_object jsonb_each jsonb_object_agg jsonb_typeof lag last_value lead
  least left length lower ltrim max min mod now nullif position rank replace right round row_number row_to_json rtrim
  split_part string_agg substr substring sum to_char to_date to_json to_jsonb to_timestamp trim unnest upper
`.trim().split(/\s+/));
const CALL = /("[^"]+"|[\w$]+)(\s*\.\s*(?:"[^"]+"|[\w$]+))?\s*\(/g;

/** Why a statement that starts like a read could still change something, or null. Reads only `bare`, so never a string. */
function mayWrite(bare: string): string | null {
  if (/^explain\b/i.test(bare) && /^explain\s*(\([^)]*\b(analyze|analyse)\b[^)]*\)|(verbose\s+)?(analyze|analyse)\b)/i.test(bare)) return "explain analyze";
  if (/^select\b/i.test(bare) && /\binto\b/i.test(bare)) return "select into";
  if (/\bfor (no key )?update\b|\bfor (key )?share\b/i.test(bare)) return "locks rows";
  for (const [, name, schema] of bare.matchAll(CALL)) {
    if (schema || !NOT_A_WRITING_CALL.has(name.toLowerCase())) return `calls function ${name}${(schema ?? "").replace(/\s/g, "")}`;
  }
  return null;
}

function describe(s: Statement): string {
  for (const [re, phrase] of ACTIONS) {
    const m = re.exec(s.bare);
    if (m) return phrase(shortName(m[1]));
  }
  if (READ_ONLY.test(s.bare)) return mayWrite(s.bare) ?? "runs a select";
  if (/^do\b/i.test(s.bare)) return "runs a do block";
  return `runs ${(/^\S+(?: \S+)?/.exec(s.bare)?.[0] ?? "a statement").toLowerCase()}`;
}

/** The capitals line on the click page, from the statements alone. */
export function buildHeadline(sql: string, test = false): string {
  const statements = prepare(sql).statements;
  const phrases = [...new Set(statements.map(describe))].filter((p) => p !== "runs a select");
  if (statements.length && !phrases.length && !test) return "THIS RUNS A SELECT ON THE LIVE ALFRED DATABASE";
  const shown = phrases.slice(0, 4).join(", ");
  const more = phrases.length > 4 ? ` AND ${phrases.length - 4} MORE` : "";
  if (test) return `THIS TEST RUNS ONCE AND IS UNDONE: ${(shown || "runs a select").toUpperCase()}${more}`;
  const lead = statements.length && statements.every((s) => READ_ONLY.test(s.bare))
    ? "THIS MAY CHANGE DATA IN THE LIVE ALFRED DATABASE"
    : "THIS CHANGES THE LIVE ALFRED DATABASE";
  return `${lead}: ${shown.toUpperCase()}${more}`;
}

const NOT_IN_TRANSACTION: RegExp[] = [
  /^create (unique )?index concurrently\b/i,
  /^drop index concurrently\b/i,
  /^reindex\b.*\bconcurrently\b/i,
  /^vacuum\b/i,
  /^alter system\b/i,
  /^(create|drop) (database|tablespace)\b/i,
];
const CREATE_INDEX = new RegExp(`^create (?:unique )?index (?:if not exists )?(?:\\S+ )?on (?:only )?${NAME}`, "i");
const CREATE_TABLE = new RegExp(`^create (?:unlogged )?table ${IF_EXISTS}${NAME}`, "i");

function slow(s: Statement, created: Set<string>): boolean {
  const b = s.bare;
  const index = CREATE_INDEX.exec(b);
  if (index) return !created.has(shortName(index[1]).toLowerCase());
  if (/^(update|delete)\b/i.test(b) && !/\bwhere\b/i.test(b)) return true;
  if (/^alter table\b/i.test(b) && /\b(type|set tablespace|set logged|set unlogged)\b/i.test(b)) return true;
  return /^(reindex|cluster)\b/i.test(b);
}

/** Why these statements belong in the SQL editor, or []. Works on any list, with or without a wrapper. */
function statementReasons(statements: Statement[]): string[] {
  const reasons: string[] = [];
  const created = new Set<string>();
  for (const s of statements) {
    const made = CREATE_TABLE.exec(s.bare);
    if (made) created.add(shortName(made[1]).toLowerCase());
    if (NOT_IN_TRANSACTION.some((re) => re.test(s.bare))) reasons.push(`cannot run in a transaction: ${s.bare.slice(0, 80)}`);
    else if (slow(s, created)) reasons.push(`may exceed the time limit: ${s.bare.slice(0, 80)}`);
  }
  return reasons;
}

const BEGIN = /^(begin|start transaction)\b/i;
const END = /^(commit|end)\b/i;
const CONTROL = /^(begin|start transaction|commit|end|rollback|abort|savepoint|release|prepare transaction)\b/i;

/**
 * The statements the runner may run, and why not. A script's own outer `begin; ... commit;` is dropped: the runner
 * holds the transaction, and a `commit` left in would make a dry run real. Any other transaction control is refused.
 */
export function prepare(sql: string): { statements: Statement[]; reasons: string[] } {
  const all = splitStatements(sql);
  if (!all.length) return { statements: [], reasons: ["there is no statement to run"] };
  const refused = { statements: all, reasons: ["it controls its own transaction, so the runner cannot wrap it"] };
  let statements = all;
  if (BEGIN.test(all[0].bare)) {
    const ends = all.flatMap((s, i) => (END.test(s.bare) ? [i] : []));
    if (ends.length !== 1) return refused;
    statements = all.filter((_, i) => i !== 0 && i !== ends[0]);
  }
  if (statements.some((s) => CONTROL.test(s.bare))) return refused;
  return { statements, reasons: statementReasons(statements) };
}

export const editorReasons = (sql: string): string[] => prepare(sql).reasons;

/** One plain line: "deletes 3 rows from wb_rules; creates table t". */
export function summarise(statements: Statement[], results: StatementResult[]): string {
  return statements
    .map((s, i) => {
      const phrase = describe(s);
      const count = results[i]?.count;
      if (!/ rows /.test(phrase) || count === undefined) return phrase;
      return phrase.replace("rows", `${count} ${count === 1 ? "row" : "rows"}`);
    })
    .filter((p) => p !== "runs a select" || statements.length === 1)
    .join("; ");
}

// A do block or a function call changes rows Postgres doesn't count for it, so only these have a number to compare.
const COUNTED = /^(insert|update|delete|merge)\b|^with\b.*\b(insert|update|delete|merge)\b/i;
const counted = (statements: Statement[]) => statements.filter((s) => COUNTED.test(s.bare));

const validExpected = (expected: unknown, wanted: number): expected is Expected[] =>
  Array.isArray(expected) && expected.length === wanted &&
  expected.every((e) => e === "unknown" || (Number.isInteger(e) && e >= 0));

/** Rows per counted statement, against what the CLI expected. An action queued before expected counts has none. */
export function countsFor(statements: Statement[], results: StatementResult[], expected?: Expected[]): Count[] {
  if (!results.length) return [];
  let at = 0;
  return statements.flatMap((s, i) => {
    if (!COUNTED.test(s.bare)) return [];
    const want = expected?.[at++];
    const count = results[i]?.count ?? 0;
    return [{ statement: i + 1, action: describe(s), count, ...(want === undefined ? {} : { expected: want }), differs: typeof want === "number" && want !== count }];
  });
}

// ---------------------------------------------------------------------------
// routes
// ---------------------------------------------------------------------------

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const RUN_ROUTES = new Set(["preview", "dry-run", "approve", "cancel"]);
const MAX_REASON = 200;

function json(body: unknown, status = 200, browser = false): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...(browser ? CORS : {}) },
  });
}

/** Constant-time comparison; the length pre-check stops timingSafeEqual's throw from leaking the length. */
function secretMatches(provided: string | null, expected: string): boolean {
  if (!provided || expected.length < MIN_SECRET) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

async function handleQueue(req: Request, deps: Deps): Promise<Response> {
  if (!secretMatches(req.headers.get("x-switchboard-queue-secret"), deps.queueSecret)) {
    return json({ ok: false, error: "unauthorized" }, 401);
  }
  const body = await readBody(req);
  const code = body?.project_code;
  const sql = body?.sql;
  if (typeof code !== "string" || !PROJECT_CODE.test(code)) return json({ ok: false, error: "project_code is missing or malformed." }, 400);
  if (typeof sql !== "string" || !sql.trim()) return json({ ok: false, error: "sql is missing." }, 400);
  if (sql.length > MAX_SQL_CHARS) return json({ ok: false, error: `sql is over ${MAX_SQL_CHARS} characters.` }, 400);
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  if (!description || description.length > MAX_DESCRIPTION || /[\r\n]/.test(description)) {
    return json({ ok: false, error: `description must be one line of at most ${MAX_DESCRIPTION} characters, saying what the SQL does.` }, 400);
  }
  const { statements, reasons } = prepare(sql);
  if (reasons.length) return json({ ok: false, error: "this goes to the SQL editor, not the queue.", reasons }, 422);

  const test = body?.test === true;
  const expected = body?.expected;
  if (test && expected !== undefined) return json({ ok: false, error: "a test action is undone, so it takes no --expect." }, 400);
  const writes = counted(statements);
  if (!test && (writes.length || expected !== undefined) && !validExpected(expected, writes.length)) {
    return json({
      ok: false,
      error: `--expect needs ${writes.length} comma-separated values, one for each insert, update and delete in order: a row count, or "unknown" if it can't be known.`,
      reasons: writes.map(describe),
    }, 422);
  }

  // Only these fields reach the row. The kind, owner and headline are never the caller's.
  const headline = buildHeadline(sql, test);
  const payload = { sql, description, ...(test ? { test } : {}), ...(!test && writes.length ? { expected } : {}) };
  const row = await deps.insertAction({
    user_id: deps.userId, kind: "sql", project_code: code, payload, headline, created_by: "cli",
  });
  return json({ ok: true, action_id: row.id, headline });
}

async function handleRun(route: string, req: Request, deps: Deps): Promise<Response> {
  const reply = (body: unknown, status = 200) => json(body, status, true);
  const jwt = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1] ?? "";
  const user = jwt ? await deps.authUser(jwt) : null;
  if (!user || user !== deps.userId) return reply({ ok: false, error: "unauthorized" }, 401);

  const body = await readBody(req);
  const token = body?.token;
  if (typeof token !== "string" || !token) return reply({ ok: false, error: "token is missing." }, 400);
  const hash = createHash("sha256").update(token).digest("hex");
  const action = await deps.findByLinkHash(hash, user);
  if (!action) return reply({ ok: false, error: "no such link." }, 404);
  if (action.link_used_at) return reply({ ok: false, error: "this link has already been used." }, 410);
  if (!action.link_expires_at || Date.parse(action.link_expires_at) <= Date.now()) {
    return reply({ ok: false, error: "this link has expired." }, 410);
  }
  // An sf_run has no link of its own: its run page approves it (switchboard-run-pages), never these routes.
  if (action.kind === "sf_run") return reply({ ok: false, error: "an sf_run is approved on its run page, not here." }, 409);
  // 7b.1 C3: an sf_dataop or sf_datawrite link left in the queue shows, spends and runs nothing.
  if (RETIRED_HELPER_KINDS.includes(action.kind ?? "")) {
    return reply({ ok: false, error: "This kind of run is retired; ask Claude to queue it as a run page." }, 409);
  }
  if (isHelperKind(action.kind)) return handleHelperRun(route, body, action, jwt, token, deps, reply);
  if (action.kind && action.kind !== "sql") return reply({ ok: false, error: `a ${action.kind} action has no link here yet.` }, 409);

  const sql = action.payload?.sql ?? "";
  const test = action.payload?.test === true;

  if (route === "preview") {
    return reply({
      ok: true, action_id: action.id, headline: action.headline, description: action.payload?.description ?? null, sql, fingerprint: action.fingerprint,
      project_code: action.project_code, expires_at: action.link_expires_at, test, ...(await stakesOf(action, deps)),
    });
  }

  const spend = async (fingerprint: string): Promise<Response | null> => {
    try {
      await deps.consume(jwt, token, fingerprint);
      return null;
    } catch (e) {
      return reply({ ok: false, error: e instanceof Error ? e.message : String(e) }, 409);
    }
  };

  if (route === "cancel") {
    const reason = typeof body?.reason === "string" ? body.reason.replace(/\s+/g, " ").trim() : "";
    if (reason.length > MAX_REASON) return reply({ ok: false, error: `the reason is over ${MAX_REASON} characters.` }, 400);
    const dry = await deps.latestDryRun(action.id);
    if (!dry) return reply({ ok: false, error: "run a dry run first." }, 409);
    const refused = await spend(action.fingerprint);
    if (refused) return refused;
    await deps.setStatus(action.id, "cancelled");
    await deps.noteCancelled(dry.id, { ...dry.result, cancelled: true, reason });
    return reply({ ok: true, run_id: dry.id, cancelled: true, reason });
  }

  if (route === "approve" && test) return reply({ ok: false, error: "a test action only runs undone." }, 409);

  const { statements, reasons } = prepare(sql);
  if (reasons.length) return reply({ ok: false, error: "this goes to the SQL editor.", reasons }, 422);

  const commit = route === "approve";
  if (commit) {
    const fingerprint = body?.fingerprint;
    if (typeof fingerprint !== "string" || !fingerprint) return reply({ ok: false, error: "fingerprint is missing." }, 400);
    if (!(await deps.hasCleanDryRun(action.id))) return reply({ ok: false, error: "run a clean dry run first." }, 409);
    const refused = await spend(fingerprint);
    if (refused) return refused;
  }

  const startedAt = new Date().toISOString();
  const outcome = await deps.runSql(statements, commit);
  if (outcome.busy && !commit) return reply({ ok: false, error: outcome.error }, 409);
  // After the run, so a busy runner leaves the link usable. The run is undone, so a lost race has changed nothing.
  if (test) {
    const refused = await spend(action.fingerprint);
    if (refused) return refused;
  }

  const counts = countsFor(statements, outcome.results, action.payload?.expected);
  const mismatch = counts.some((c) => c.differs);
  // A real run has committed by now, so a mismatch there is reported and doesn't turn it into a failure.
  const ok = outcome.ok && (commit || !mismatch);
  const summary = outcome.ok
    ? summarise(statements, outcome.results) + (mismatch ? ". Counts differ from what was expected." : "")
    : `failed at statement ${outcome.failedAt ?? "?"}: ${outcome.error}`;
  const conformance = commit && outcome.ok ? await deps.conformance() : undefined;
  const runId = await deps.recordRun({
    user_id: action.user_id, action_id: action.id, mode: commit ? "real" : "dry_run", summary,
    result: { ok, statements: outcome.results, counts, mismatch, error: outcome.error, failed_at: outcome.failedAt, conformance },
    started_at: startedAt, finished_at: new Date().toISOString(),
  });
  if (commit || test) await deps.setStatus(action.id, outcome.ok ? "succeeded" : "failed");
  return reply({ ok, run_id: runId, summary, conformance, counts, mismatch, ...(test ? { test } : {}) });
}

/**
 * A git, sf_check (s86pa), sb_setup, sf_read or sf_dataquery link (spec 11.3-11.5). Nothing runs here: Approve, with
 * Alex's signed-in session, the token and the fingerprint, spends the link, which marks the action consumed, and the
 * pickup hands it to the desktop helper. No dry run exists, so none is asked for.
 */
async function handleHelperRun(
  route: string, body: Record<string, unknown> | null, action: Action, jwt: string, token: string, deps: Deps,
  reply: (body: unknown, status?: number) => Response,
): Promise<Response> {
  if (route === "preview") {
    return reply({
      ok: true, kind: action.kind, action_id: action.id, headline: action.headline, payload: action.payload,
      fingerprint: action.fingerprint, project_code: action.project_code, expires_at: action.link_expires_at,
      ...(await stakesOf(action, deps)),
    });
  }
  if (route === "dry-run") return reply({ ok: false, error: `a ${action.kind} action has no dry run.` }, 409);

  const spend = async (fingerprint: string): Promise<Response | null> => {
    try {
      await deps.consume(jwt, token, fingerprint);
      return null;
    } catch (e) {
      return reply({ ok: false, error: e instanceof Error ? e.message : String(e) }, 409);
    }
  };

  if (route === "cancel") {
    const reason = typeof body?.reason === "string" ? body.reason.replace(/\s+/g, " ").trim() : "";
    if (reason.length > MAX_REASON) return reply({ ok: false, error: `the reason is over ${MAX_REASON} characters.` }, 400);
    const refused = await spend(action.fingerprint);
    if (refused) return refused;
    await deps.setStatus(action.id, "cancelled");
    return reply({ ok: true, action_id: action.id, cancelled: true, reason });
  }

  // approve
  const fingerprint = body?.fingerprint;
  if (typeof fingerprint !== "string" || !fingerprint) return reply({ ok: false, error: "fingerprint is missing." }, 400);
  const refused = await spend(fingerprint);
  if (refused) return refused;
  return reply({ ok: true, action_id: action.id, sent: true });
}

// ---------------------------------------------------------------------------
// the desktop helper: pickup and result (spec 11)
// ---------------------------------------------------------------------------

/** A picked action with no result after this long is marked failed at the next pickup, so its project's queue moves. */
export const PICK_TIMEOUT_MS = 30 * 60 * 1000;
/**
 * The LONG_PICK_KINDS limit: a run page's data operation, or an sf_dataquery's export, can take far longer than
 * 30 minutes.
 */
export const DATAOP_PICK_TIMEOUT_MS = 4 * 60 * 60 * 1000;
const MAX_SUMMARY = 300;
const MAX_OUTPUT = 8000;
const TIMED_OUT = "timed out: the helper picked this up but never reported a result.";

const pickupAuthorised = (req: Request, deps: Deps) =>
  secretMatches(req.headers.get("x-switchboard-pickup-key"), deps.pickupKey);

const isHelperKind = (k: unknown): k is string => typeof k === "string" && (HELPER_KINDS as readonly string[]).includes(k);
/** A kind a helper may name in its kinds: a helper kind, or a retired one an older helper still names (7b.1 C3). */
const isNameableKind = (k: unknown): k is string => isHelperKind(k) || (typeof k === "string" && RETIRED_HELPER_KINDS.includes(k));

/**
 * The kinds the helper says it runs: body `kinds`, an array. None given means git only, the helper before s86e.
 * Served exactly: git alone, every helper kind, or one of the older full sets. Only a helper naming a production kind
 * has its kinds passed on, so only it can be handed one (O3). 7b.1 C3: an older set is served without sf_dataop and
 * sf_datawrite, so no helper is handed one; a set left with no production kind (the five of dataops_alfred-d4x) gets
 * the pickup's default four.
 */
function pickupKinds(body: Record<string, unknown> | null): { pick?: "git" | "helper"; kinds?: string[]; error?: string } {
  const kinds = body?.kinds;
  if (kinds === undefined || kinds === null) return { pick: "git" };
  if (!Array.isArray(kinds) || !kinds.length || !kinds.every(isNameableKind)) {
    return { error: `kinds must be a list of helper kinds: ${HELPER_KINDS.join(", ")}.` };
  }
  const set = new Set(kinds);
  const exactly = (list: readonly string[]) => set.size === list.length && list.every((k) => set.has(k));
  if (set.size === 1 && set.has("git")) return { pick: "git" };
  if (exactly(HELPER_KINDS)) return { pick: "helper", kinds: [...HELPER_KINDS] };
  const older = OLDER_KIND_SETS.find(exactly);
  if (older) {
    const served = older.filter((k) => !RETIRED_HELPER_KINDS.includes(k));
    // The default never hands out sf_dataquery or sf_run. A helper from before s89c refuses an sf_read it is handed,
    // and that refusal closes the run.
    return served.some((k) => k === "sf_dataquery" || k === "sf_run") ? { pick: "helper", kinds: served } : { pick: "helper" };
  }
  return { error: `kinds must be ["git"], all of ${HELPER_KINDS.join(", ")}, or one of the older full sets; the pickup cannot serve a part of them.` };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * r4: body `pickup_id`, one uuid per approve click that the helper sends again on every retry of that pickup, so a
 * retry after a lost reply gets the same action (switchboard_pickup_* p_pickup_id, migration 247). Absent or null:
 * none. Sent in lower case.
 */
function pickupIdOf(body: Record<string, unknown> | null): { pickupId?: string; error?: string } {
  const id = body?.pickup_id;
  if (id === undefined || id === null) return {};
  if (typeof id !== "string" || !UUID.test(id)) {
    return { error: "pickup_id: not a uuid — send one uuid per approve click, the same on every retry, or leave it out." };
  }
  return { pickupId: id.toLowerCase() };
}

/** An approved action not picked up within this long is failed by the next pickup (migration 247), so it never runs. */
export const APPROVED_PICKUP_LIMIT_MS = 15 * 60 * 1000;

/** A queued action needing no click and not picked up within this long is failed by the next pickup. */
const QUEUED_PICKUP_LIMIT_MS = 10 * 60 * 1000;

/**
 * r4, for B's reinstall check, asked at Alex's click only: what the helper still owes. `unpicked` are actions ready
 * for the helper and not yet picked up: approved (consumed), or queued needing no click. `stale` marks one the next
 * pickup fails anyway (approved over 15 minutes ago, queued over 10), so it never runs and doesn't block.
 * `unreported` are picked-up actions with no result yet. Their `stale` says the next pickup will mark them timed
 * out (30 minutes, or 4 hours for LONG_PICK_KINDS), but the helper may still be running one, so every unreported
 * entry blocks. `clear` is true when nothing blocks. Read-only: it fails nothing and picks nothing.
 */
async function handlePending(req: Request, deps: Deps, now: number): Promise<Response> {
  if (!pickupAuthorised(req, deps)) return json({ ok: false, error: "unauthorized" }, 401);
  const { unpicked, picked } = await deps.pendingActions(deps.userId);
  const unpickedOut = unpicked.map((a) => {
    const queued = a.status === "queued";
    const approvedAt = queued ? a.created_at : a.link_used_at ?? a.created_at;
    const limit = queued ? QUEUED_PICKUP_LIMIT_MS : APPROVED_PICKUP_LIMIT_MS;
    return { action_id: a.id, kind: a.kind, project_code: a.project_code, status: a.status, approved_at: approvedAt,
             stale: Date.parse(approvedAt) < now - limit };
  });
  const unreported = picked.map((a) => {
    const limit = LONG_PICK_KINDS.includes(a.kind) ? DATAOP_PICK_TIMEOUT_MS : PICK_TIMEOUT_MS;
    return { action_id: a.id, run_id: a.run_id, kind: a.kind, project_code: a.project_code, picked_up_at: a.picked_up_at,
             stale: Date.parse(a.picked_up_at) < now - limit };
  });
  const clear = !unreported.length && !unpickedOut.some((e) => !e.stale);
  // 7b.1 s9 (contract 11): the reviews waiting on the helper's diff, for it to send to /code-diff. They don't block
  // `clear` (nothing runs in an org); a failed read leaves them out, never failing the reinstall check.
  let codeDiff: { review_id: string; repo: string; commit: string }[] = [];
  try {
    // s13 (item 5): never one without its repo; the helper couldn't diff it.
    codeDiff = (deps.codeDiffsPending ? await deps.codeDiffsPending(deps.userId) : [])
      .filter((c) => typeof c.repo === "string" && c.repo.trim() !== "");
  } catch (e) {
    console.error("[switchboard-runner] code diffs read failed:", messageOf(e));
  }
  return json({ ok: true, clear, unpicked: unpickedOut, unreported, code_diff: codeDiff });
}

/** 7b.1 s9 (contract 11): the most a /code-diff body may be, in bytes. */
export const CODE_DIFF_MAX_BYTES = 2 * 1024 * 1024;
const HEX40 = /^[0-9a-f]{40}$/;
const DIFF_STATUSES = ["added", "modified", "deleted", "renamed"];

/** Why a /code-diff body can't be stored, or null: its shape, as switchboard_record_code_diff checks it. */
export function codeDiffProblem(b: Record<string, unknown> | null): string | null {
  const keys = ["review_id", "repo", "commit", "base_commit", "files", "git_version"];
  if (!b) return "the body must be a JSON object.";
  const extra = Object.keys(b).filter((k) => !keys.includes(k));
  if (extra.length) return `leave ${extra.join(", ")} out: the body is {${keys.join(", ")}}.`;
  if (typeof b.review_id !== "string" || !UUID.test(b.review_id)) return "review_id must be the code review's uuid, from /pending's code_diff.";
  if (typeof b.repo !== "string" || !b.repo.trim() || b.repo.length > 240) return "repo must be the repository's path, at most 240 characters.";
  if (typeof b.commit !== "string" || !HEX40.test(b.commit)) return "commit must be the reviewed commit, 40 lower-case hex characters.";
  if (typeof b.base_commit !== "string" || !HEX40.test(b.base_commit)) return "base_commit must be 40 lower-case hex characters.";
  if (typeof b.git_version !== "string" || !b.git_version.trim() || b.git_version.length > 100) return "git_version must be git --version's line.";
  if (!Array.isArray(b.files) || b.files.length < 1 || b.files.length > 200) return "files must list 1 to 200 changed files.";
  const seen = new Set<string>();
  for (const [i, f] of b.files.entries()) {
    const bad = !isPlain(f) || Object.keys(f).some((k) => !["path", "old_path", "status", "patch"].includes(k))
      || typeof f.path !== "string" || !f.path.trim() || f.path.length > 400
      || !DIFF_STATUSES.includes(f.status as string) || typeof f.patch !== "string"
      || ((f.status === "renamed") !== (f.old_path !== undefined))
      || (f.old_path !== undefined && (typeof f.old_path !== "string" || !f.old_path.trim() || f.old_path.length > 400));
    if (bad) return `files[${i}] must be {path, old_path (on a rename only), status: ${DIFF_STATUSES.join(", ")}, patch (git diff -U10, no colour)}.`;
    if (seen.has(f.path as string)) return `files[${i}]: ${f.path} is listed twice.`;
    seen.add(f.path as string);
  }
  return null;
}

/**
 * 7b.1 s9 (contract 11): POST /code-diff, with the pickup key. The desktop helper sends the git diff of a code review
 * at its full commit; switchboard_record_code_diff stores it once (the same diff again answers already) and refuses one
 * at another commit. A refusal is 422, retry false; anything else 503, retry true.
 */
async function handleCodeDiff(req: Request, deps: Deps): Promise<Response> {
  if (!pickupAuthorised(req, deps)) return json({ ok: false, error: "unauthorized" }, 401);
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > CODE_DIFF_MAX_BYTES) {
    return json({ ok: false, retry: false, error: "the diff is over 2 MB; the review page can't take it. Tell Alex." }, 413);
  }
  let body: Record<string, unknown> | null = null;
  try {
    const parsed = JSON.parse(raw);
    body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch { /* refused below */ }
  const problem = codeDiffProblem(body);
  if (problem) return json({ ok: false, retry: false, error: problem }, 400);
  if (!deps.recordCodeDiff) return json({ ok: false, retry: true, error: "the runner can't store a diff yet." }, 503);
  try {
    const reply = await deps.recordCodeDiff(deps.userId, body!);
    return json({ ok: true, ...reply });
  } catch (e) {
    const code = sqlstateOf(e);
    if (["P0002", "22023", "55000", "23514"].includes(code)) {
      return json({ ok: false, retry: false, code, error: blankIds(messageOf(e)).slice(0, 300) }, 422);
    }
    return json({ ok: false, retry: true, error: `storing the diff: ${messageOf(e)}` }, 503);
  }
}

/** Fail every pick older than the timeout, then hand out the next ready action of a kind the helper asked for, or null. */
async function handlePickup(req: Request, deps: Deps, now: number): Promise<Response> {
  if (!pickupAuthorised(req, deps)) return json({ ok: false, error: "unauthorized" }, 401);
  const body = await readBody(req);
  const { pick, kinds, error } = pickupKinds(body);
  if (error) return json({ ok: false, error }, 400);
  const { pickupId, error: idError } = pickupIdOf(body);
  if (idError) return json({ ok: false, error: idError }, 400);
  const stale = await deps.stalePicks(deps.userId, new Date(now - PICK_TIMEOUT_MS).toISOString(),
    new Date(now - DATAOP_PICK_TIMEOUT_MS).toISOString());
  for (const s of stale) {
    if (s.run_id) {
      await deps.finishRun(s.run_id, { summary: TIMED_OUT, result: { ok: false, timed_out: true }, finished_at: new Date(now).toISOString() });
    }
    await deps.setStatus(s.action_id, "failed");
  }
  // r4: the pickup id only when sent, so a helper without one calls exactly as before.
  const picked = pick === "helper"
    ? await (pickupId ? deps.pickupHelper(deps.userId, kinds, pickupId)
      : kinds ? deps.pickupHelper(deps.userId, kinds) : deps.pickupHelper(deps.userId))
    : await (pickupId ? deps.pickupGit(deps.userId, pickupId) : deps.pickupGit(deps.userId));
  // pickup_git returns no kind; everything it hands out is git.
  const action = picked && pick === "git" ? { ...picked, kind: "git" } : picked;
  const extra = { timed_out: stale.map((s) => s.action_id), ...(await expiredOf(deps, now)) };
  if (action?.kind === "sf_run") return sfRunPickup(action, deps, now, extra, body?.phases);
  return json({ ok: true, action, ...extra });
}

/** How far back /pickup's `expired` looks. The helper calls /pickup only when something prompts it, so pickups can be
 *  hours apart: a day covers a lost reply, a failed read or a 500 (the next pickup repeats them), and any clock gap. */
export const EXPIRED_LOOKBACK_MS = 24 * 60 * 60 * 1000;

/**
 * s6 (M): the approved helper actions failed for never being picked up, read after this call's pickup function has
 * returned. That function's expiry commits before it returns, so this read sees every expiry it made, and any a
 * concurrent pickup (or a run page's resend, which writes the same failure_reason) committed first: repeats, which the
 * helper de-dupes by action id. Each one is in the reply of the call that made it, and in every reply for a day. The
 * read is tried twice; if both fail the field is left out, never failing the pickup, whose action is already picked.
 */
async function expiredOf(deps: Deps, now: number): Promise<{ expired?: { action_id: string; kind: string; project_code: string }[] }> {
  const since = new Date(now - EXPIRED_LOOKBACK_MS).toISOString();
  try {
    const rows = await deps.expiredSince(deps.userId, since).catch(() => deps.expiredSince(deps.userId, since));
    const seen = new Set<string>();
    const expired = [];
    for (const r of rows) {
      if (seen.has(r.action_id)) continue;
      seen.add(r.action_id);
      expired.push({ action_id: r.action_id, kind: r.kind, project_code: r.project_code });
    }
    return { expired };
  } catch (e) {
    console.error("[switchboard-runner] expired read failed:", messageOf(e));
    return {};
  }
}

// ---------------------------------------------------------------------------
// sb3_runner-r4q s4: sf_run, a run page's approval (248; pages contract parts 2, 4.4, 4.5, 10c). The action's payload
// is {link_id} only: what to run is the run link's request, read here with the service role. The helper reports
// {ok, pass, checks, sample?}; the runner records the run, then the evidence (251), then the sample (250).
// ---------------------------------------------------------------------------

/**
 * The result line for a run page's run (part 4.4), by its link id: done: PASS, done: FAIL, or failed. A pretend run's
 * (sb3_pages-h6v s29) starts "SIMULATION ": its data was made up. A real run's is unchanged.
 */
export const sfRunLine = (linkId: string, ok: boolean, pass?: unknown, simulated = false) =>
  `${simulated ? "SIMULATION " : ""}run ${linkId} ${ok ? (pass === true ? "done: PASS" : "done: FAIL") : "failed"}`;

/**
 * The run modes an sf_run's result is taken for (s29): real, and pretend (256: pickup_helper opens a pretend request's
 * sf_run run as pretend, from the payload's pretend that consume sets). The runner only records a pretend result; whether the run and its
 * request agree is the 256 functions' check (evidence and outcome refuse a mismatch, 55000). Other kinds stay real.
 */
export const SF_RUN_MODES = ["real", "pretend"];

/**
 * 7b.1 s9 (contract 7, 12): the logic run's phases an sf_run's payload may name (Start has none). A phase the runner
 * doesn't know is refused at pickup; so is one the helper doesn't list in its pickup's `phases`, so a helper from
 * before 7b.2 is never handed Check results, which it would run as the write.
 */
export const SF_RUN_PHASES = ["deploy_count", "check_results"];
/** The most a phase's findings (result.deploy_count, result.check_results) may take on the run row. */
const PHASE_FINDINGS_MAX = 65536;
const phaseOf = (payload: Record<string, unknown> | null | undefined): unknown => payload?.phase;

/**
 * 7b.1 s9: why a phase's findings can't be kept, or null. Deploy and count reports deploy_count {count, deployed,
 * checks}; Check results reports check_results {job, read_back, removed, id_file}; each only on its own phase, an
 * object of at most 64 KB. The page reads them as runContract's deployCountFound and checkResultsFound do.
 */
export function phaseFindingsProblem(body: Record<string, unknown>, phase: unknown): string | null {
  for (const [key, own] of [["deploy_count", "deploy_count"], ["check_results", "check_results"]] as const) {
    const v = body[key];
    if (v === undefined) continue;
    if (phase !== own) return `${key} is reported only by the logic run's ${own === "deploy_count" ? "Deploy and count" : "Check results"} request.`;
    if (!isPlain(v)) return `${key} must be an object.`;
    if (JSON.stringify(v).length > PHASE_FINDINGS_MAX) return `${key} is over 64 KB.`;
    const allowed = key === "deploy_count" ? ["count", "deployed", "checks"] : ["job", "read_back", "removed", "id_file"];
    const extra = Object.keys(v).filter((k) => !allowed.includes(k));
    if (extra.length) return `${key} is {${allowed.join(", ")}}; leave ${extra.join(", ")} out.`;
    if (key === "deploy_count") {
      if (v.count !== undefined && v.count !== null && !(Number.isInteger(v.count) && (v.count as number) >= 0)) return "deploy_count.count must be a whole number, or null.";
      if (v.deployed !== undefined && typeof v.deployed !== "boolean") return "deploy_count.deployed must be true or false.";
      if (v.checks !== undefined && !(Array.isArray(v.checks) && v.checks.every((c) => isPlain(c) && ["on_github", "class", "meta_xml"].includes(c.check as string) && typeof c.pass === "boolean"))) {
        return "deploy_count.checks must be a list of {check: on_github, class or meta_xml, pass: true or false, detail?}.";
      }
    } else {
      if (v.removed !== undefined && !(Array.isArray(v.removed) && v.removed.every((x) => typeof x === "string"))) return "check_results.removed must be a list of the names removed.";
      if (v.id_file !== undefined && !["deleted", "left", "none"].includes(v.id_file as string)) return "check_results.id_file must be deleted, left or none.";
    }
  }
  return null;
}

const linkIdOf = (payload: Record<string, unknown> | null | undefined) =>
  typeof payload?.link_id === "string" ? payload.link_id : "";

/**
 * The picked sf_run with its link (every column but token_hash) and its request (whole). Never the sample: the page
 * shows it, the helper never needs it. A missing link or request can't be run, so the action fails and the pickup is
 * refused naming the fix; a read that throws leaves the pick open, so the helper's retry with the same pickup_id gets
 * the same action and reads again.
 */
async function sfRunPickup(action: PickedAction, deps: Deps, now: number, extra: Record<string, unknown>,
                           helperPhases: unknown = undefined): Promise<Response> {
  const linkId = linkIdOf(action.payload);
  // 7b.1 s9 (contract 12): a phase the runner doesn't know, or the helper didn't list, is refused, never handed out.
  const phase = phaseOf(action.payload);
  if (phase !== undefined) {
    const known = typeof phase === "string" && SF_RUN_PHASES.includes(phase);
    const listed = known && Array.isArray(helperPhases) && helperPhases.includes(phase);
    if (!listed) {
      const error = known
        ? `sf_run ${action.action_id}: the desktop helper doesn't list the phase ${phase} in its pickup, so it is from before 7b.2 and would run it as the write; update the helper, then press the button again. Nothing ran.`
        : `sf_run ${action.action_id}: the runner doesn't know the phase ${JSON.stringify(phase).slice(0, 60)}; ask Claude. Nothing ran.`;
      await deps.finishRun(action.run_id, { summary: error.slice(0, MAX_SUMMARY), result: { ok: false, refused: "phase" }, finished_at: new Date(now).toISOString() });
      await deps.setStatus(action.action_id, "failed");
      return json({ ok: false, error, action_id: action.action_id, run_id: action.run_id, project_code: action.project_code,
                    ...(linkId ? { line: sfRunLine(linkId, false, undefined, action.payload?.pretend === true) } : {}), ...extra }, 409);
    }
  }
  const link = linkId ? await deps.runLink(linkId, deps.userId) : null;
  const request = link && typeof link.request_id === "string" ? await deps.runRequest(link.request_id, deps.userId) : null;
  if (!link || !request) {
    const why = !link ? `no run link ${linkId || "(none in the payload)"}` : `run link ${linkId} has no request ${link.request_id}`;
    const error = `sf_run ${action.action_id}: ${why} — its request was deleted; queue the request again and approve its new link.`;
    await deps.finishRun(action.run_id, { summary: error.slice(0, MAX_SUMMARY), result: { ok: false }, finished_at: new Date(now).toISOString() });
    await deps.setStatus(action.action_id, "failed");
    return json({ ok: false, error, action_id: action.action_id, run_id: action.run_id, project_code: action.project_code,
                  ...(linkId ? { line: sfRunLine(linkId, false, undefined, action.payload?.pretend === true) } : {}), ...extra }, 409);
  }
  const { token_hash: _hash, ...shown } = link;
  // sb3_pages-h6v s54b (spec 17.31.7): a data operation's rerun ("Run the pre-check and rehearsal again") is handed the
  // module's rerun row (page precheck, base_page dataop, rerun_manifest kept); every other action, the stored row.
  const run = action.action_id === link.rerun_action_id ? rerunRunRow(request) : request;
  return json({ ok: true, action: { ...action, link: shown, request: run }, ...extra });
}

/** The pre-check's check names and orgs, as switchboard_record_run_evidence (251) takes them. */
export const SF_RUN_CHECKS = ["count", "login", "automation", "backup", "sample", "rehearsal", "tests"];
/** s40 (O39): the most tests a sandbox run reports, as the other nine-digit counts. */
const TESTS_MAX = 999_999_999;
/** 7b.1 s9: a Salesforce job Id (15 or 18 letters and digits) and an ISO time, as switchboard_record_run_outcome checks them. */
const JOB_ID = /^[A-Za-z0-9]{15}([A-Za-z0-9]{3})?$/;
const ISO_TIME = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})(\.[0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$/;
/** s9 (cold review): a real date and time, as the database's cast needs: Date.parse rolls 2026-02-30 over to March. */
export const isoTimeOk = (s: unknown): boolean => {
  const m = typeof s === "string" ? ISO_TIME.exec(s) : null;
  if (!m) return false;
  const [y, mo, d, h, mi, se] = m.slice(1, 7).map(Number);
  const day = new Date(Date.UTC(y, mo - 1, d));
  return day.getUTCFullYear() === y && day.getUTCMonth() === mo - 1 && day.getUTCDate() === d && h <= 23 && mi <= 59 && se <= 59;
};
const isLogicRequest = (request: Record<string, unknown> | null) =>
  Boolean(request && isPlain(request.request) && isPlain(request.request.operation) && request.request.operation.kind === "logic");
/**
 * s41d: whether the run's steps run the sandbox tests. A correction page lists only what its edit runs again, so a logic
 * records_filter correction has no run_sandbox_tests and keeps the tests evidence it has. Without steps (no request,
 * or none listed), true, as before.
 */
const runsSandboxTests = (request: Record<string, unknown> | null) => {
  const steps = request && isPlain(request.request) ? request.request.steps : undefined;
  return !Array.isArray(steps) || steps.some((s) => isPlain(s) && s.code === "run_sandbox_tests");
};
const logicClassOf = (request: Record<string, unknown> | null): Record<string, unknown> =>
  (isLogicRequest(request) && isPlain((request!.request as Record<string, unknown>).operation)
    && isPlain(((request!.request as Record<string, unknown>).operation as Record<string, unknown>).class)
    ? ((request!.request as Record<string, unknown>).operation as Record<string, unknown>).class as Record<string, unknown> : {});
/**
 * s40 (O36): why a logic run's write report can't be kept, or null: write.job {batches_done, batches, errors}, write.input
 * the request's class.input, and class_kept {name, why} (the request's class, on a stop or failure only), its shape
 * as runContract's classKeptProblem. Each only on a logic data operation.
 */
function logicWriteProblem(body: Record<string, unknown>, kind: SfRunKind, request: Record<string, unknown> | null): string | null {
  const w = isPlain(body.write) ? body.write : null;
  const logicWrite = kind === "write" && request?.base_page === "dataop" && isLogicRequest(request);
  if (w && (w.job !== undefined || w.input !== undefined) && !logicWrite) return "write.job and write.input are reported only by a logic run's data operation.";
  if (w && w.id_file !== undefined && !logicWrite) return "write.id_file is reported only by a logic run's data operation; a removal page reports it in write.remove.";
  if (w && w.class_kept !== undefined) return "class_kept goes beside write, not inside it.";
  if (body.class_kept !== undefined && !logicWrite) return "class_kept is reported only by a logic run's data operation.";
  if (!logicWrite) return null;
  if (w?.job !== undefined) {
    // 7b.1 s9 (contract 7): Start reports the job it started, {id, started_at}, which goes on the request's outcome
    // (switchboard_record_run_outcome takes the same shapes) for Check results to read; the counts may come with it.
    const j = w.job;
    const c = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= TESTS_MAX;
    const COUNTS = ["batches_done", "batches", "errors"];
    const keys = isPlain(j) ? Object.keys(j) : [];
    const hasIds = keys.includes("id") || keys.includes("started_at");
    const hasCounts = COUNTS.some((k) => keys.includes(k));
    const idsOk = !hasIds || (typeof j!.id === "string" && JOB_ID.test(j!.id) && isoTimeOk(j!.started_at));
    const countsOk = !hasCounts || (COUNTS.every((k) => c(j![k])) && (j!.batches_done as number) <= (j!.batches as number));
    if (!isPlain(j) || keys.some((k) => !["id", "started_at", ...COUNTS].includes(k)) || !(hasIds || hasCounts) || !idsOk || !countsOk) {
      return "write.job is {id, started_at} (the Salesforce job Id and an ISO time), {batches_done, batches, errors} (each a whole number, batches_done no more than batches), or both.";
    }
  }
  const input = logicClassOf(request).input;
  if (w?.input !== undefined && w.input !== input) return `write.input must be the request's class input, ${String(input)}.`;
  // s40b: the Id file (ids input only) is deleted or left; a search run has none.
  if (w?.id_file !== undefined) {
    // s41d (data runs): an ids-input run that stopped before upload_ids (ok true, pass false, no batch job) uploaded no
    // file. Cold review: never on a failed run (ok false), which may have died inside upload_ids.
    const beforeUpload = input === "ids" && w.job === undefined && body.ok === true && body.pass === false;
    const allowed = input === "ids" ? ["deleted", "left", ...(beforeUpload ? ["none"] : [])] : ["none"];
    if (!allowed.includes(w.id_file as string)) {
      return input === "ids" && w.id_file === "none"
        ? "write.id_file is none on ids input only when the run stopped before upload_ids: ok true, pass false, no write.job."
        : `write.id_file must be ${allowed.join(" or ")} on ${String(input)} input.`;
    }
  }
  // Cold review: an ids-input run that succeeded says what became of its Id file, so a file left never reads clean.
  if (input === "ids" && body.ok === true && w?.id_file === undefined) {
    return "a logic run on ids input that succeeded must report write.id_file: deleted or left.";
  }
  if (body.class_kept !== undefined) {
    const p = classKeptProblem(body.class_kept) as string | null;
    if (p) return p;
    if ((body.class_kept as Record<string, unknown>).name !== logicClassOf(request).name) return "class_kept.name must be the request's class.";
    if (body.ok === true && body.pass === true && !(w && isPlain(w.stopped))) {
      return "class_kept comes only on a stop or failure; a run that passed removed its class, or kept it by the setting.";
    }
  }
  return null;
}
const SF_RUN_ORGS = ["production", "sandbox"];
const COMMIT = /^[0-9a-f]{7,40}$/;

/**
 * Why an sf_run report can't be kept, or null. The one place its shape is checked, while the evidence shape is still
 * the data runs thread's proposal: {ok, pass, checks: [{check, org, commit?}], sample?}. pass is required when ok;
 * checks may be left out or empty (a run with nothing to record); sample is an object (250 checks its records).
 * s32: a pre-check that stopped at the rehearsal adds failed_check: 'rehearsal' (item b); a check page's run reports
 * check: {job, at_goal, at_backup, neither} instead of pass (item e), its shape as runContract's checkResultProblem.
 */
export function sfRunReportProblem(body: Record<string, unknown>, kind: SfRunKind = "pre-check",
                                   request: Record<string, unknown> | null = null): string | null {
  if (body.pass !== undefined && typeof body.pass !== "boolean") return "pass must be true or false.";
  // s32 (item e): a check reports what it found, not pass; its result is `check`, required when it succeeded.
  if (kind === "check") {
    // s32 cold review: a check reports check instead of pass, and keeps no checks or sample.
    const extra = ["pass", "checks", "failed_check", "sample", "kept_test_records", "reads", "class_kept"].filter((k) => body[k] !== undefined);
    if (extra.length) return `a check page's run reports check, not ${extra.join(", ")}; leave ${extra.length === 1 ? "it" : "them"} out.`;
    if (body.check === undefined) return body.ok === true ? "a check that succeeded must report check: {job, at_goal, at_backup, neither}." : null;
    if (body.ok !== true) return "check comes only with ok true; a failed check run reports no check.";
    return checkResultProblem(body.check);
  }
  if (body.check !== undefined) return "check is reported only by a check page's run.";
  if (body.ok === true && typeof body.pass !== "boolean") return "an sf_run that succeeded must report pass, true or false.";
  if (body.pass === true && body.ok !== true) return "pass can be true only when ok is true.";
  // s32 (item b, 15.3): a pre-check that stopped at the sandbox rehearsal: {ok: true, pass: false, failed_check:
  // 'rehearsal', checks: [the production checks that passed]}, never a rehearsal among them.
  if (body.failed_check !== undefined) {
    if (kind === "write") return "failed_check is reported only by a pre-check.";
    if (body.failed_check !== "rehearsal") return "failed_check must be \"rehearsal\": only a stop at the sandbox rehearsal keeps checks.";
    if (body.ok !== true || body.pass !== false) return "failed_check comes only with ok true and pass false.";
    if (!Array.isArray(body.checks) || body.checks.length === 0) return "failed_check needs checks: the production checks that passed.";
    if (body.checks.some((c) => isPlain(c) && c.check === "rehearsal")) return "a run that failed at the rehearsal never lists a rehearsal in checks.";
    if (body.sample !== undefined) return "a run that failed at the rehearsal keeps no sample; leave it out.";
  }
  if (body.checks !== undefined) {
    if (!Array.isArray(body.checks)) return "checks must be a list of {check, org, commit?}.";
    const bad = body.checks.find((c) => !isPlain(c) || !SF_RUN_CHECKS.includes(c.check as string) || !SF_RUN_ORGS.includes(c.org as string) ||
      (c.commit !== undefined && !(typeof c.commit === "string" && COMMIT.test(c.commit))) ||
      Object.keys(c).some((k) => !["check", "org", "commit", "count"].includes(k)));
    if (bad !== undefined) {
      return `every check must be {check, org, commit?}: check one of ${SF_RUN_CHECKS.join(", ")}; org production or sandbox; commit a hex hash.`;
    }
    if (new Set(body.checks.map((c) => c.check)).size !== body.checks.length) return "checks names a check twice.";
    // s40 (O39): a logic run's sandbox tests, {check: tests, org: sandbox, count, commit?}; count only there.
    for (const c of body.checks as Record<string, unknown>[]) {
      if (c.check !== "tests" && c.count !== undefined) return "count goes only on the tests check.";
      if (c.check === "tests") {
        if (kind !== "pre-check" || !isLogicRequest(request)) return "the tests check comes only from a logic run's pre-check.";
        if (c.org !== "sandbox" || !Number.isInteger(c.count) || (c.count as number) < 1 || (c.count as number) > TESTS_MAX) {
          return "the tests check must be {check: tests, org: sandbox, count, commit?}: count the tests that passed, a whole number of 1 or more.";
        }
      }
    }
    // Cold review: a logic pre-check that passed reports its sandbox tests, or its write could never pass. s41d: only
    // when its steps run them; a correction that doesn't (records_filter) keeps the tests evidence it has (261).
    const testsRun = runsSandboxTests(request);
    if (kind === "pre-check" && isLogicRequest(request) && testsRun && body.ok === true && body.pass === true
        && !body.checks.some((c) => isPlain(c) && c.check === "tests")) {
      return "a logic run's pre-check that passed must report the tests check: {check: tests, org: sandbox, count}.";
    }
    if (!testsRun && body.checks.some((c) => isPlain(c) && c.check === "tests")) {
      return "the tests check comes only from a run whose steps include run_sandbox_tests; this one's don't.";
    }
    // s43b (data runs' w33): a logic run's rehearsal names the commit it rehearsed, the class's, as the tests check
    // does; Approve (261's consume) needs the rehearsal at operation.class.commit, so a wrong or missing one is refused
    // here, at the pre-check (or the correction that reruns it), never first at Approve.
    // Cold review: the tests check too, for the same reason (consume needs it at class.commit as well).
    const want = logicClassOf(request).commit;
    if (kind === "pre-check" && isLogicRequest(request) && typeof want === "string") {
      const of = (name: string) => (body.checks as unknown[]).find((c) => isPlain(c) && c.check === name) as Record<string, unknown> | undefined;
      const rh = of("rehearsal");
      if (rh && rh.commit !== want) {
        return `the rehearsal check must carry commit: operation.class.commit (${want}), the reviewed class it rehearsed; it has ${rh.commit === undefined ? "none" : String(rh.commit)}. Rehearse that commit and report it as {check: rehearsal, org: sandbox, commit}.`;
      }
      const ts = of("tests");
      if (ts && ts.commit !== want) {
        return `the tests check must carry commit: operation.class.commit (${want}), the reviewed class its tests ran on; it has ${ts.commit === undefined ? "none" : String(ts.commit)}. Run the tests on that commit and report it as {check: tests, org: sandbox, count, commit}.`;
      }
    }
  }
  if (body.sample !== undefined) {
    const records = isPlain(body.sample) ? body.sample.records : undefined;
    if (!Array.isArray(records) || records.length < 1 || records.length > 2) {
      return "sample must be an object: {records: [one record, or two for an upsert]}.";
    }
  }
  // s36b (O18, 17.1, 17.7), 2.rp1 M2b (contract 5 revision 24, Q50, Q57): the TEST records a pre-check kept or left in
  // its rehearsal sandbox, {sandbox, objects: [{object, count}]} in clean-up order (children first), on a pass or a FAIL
  // at the rehearsal, never on ok false; without keep_test_records only on a stop at the rehearsal. The old
  // {count, sandbox} is refused. The migration's switchboard_record_kept_test_records records them, one set per object.
  if (body.kept_test_records !== undefined) {
    if (kind !== "pre-check") return "kept_test_records is reported only by a pre-check's run.";
    if (body.ok !== true || !(body.pass === true || (body.pass === false && body.failed_check === "rehearsal"))) {
      return "kept_test_records comes only with a pass, or a FAIL at the rehearsal (ok true, pass false, failed_check rehearsal).";
    }
    const req = request && isPlain(request.request) ? request.request : null;
    if (req && req.keep_test_records !== true && body.pass !== false) {
      return "kept_test_records comes without keep_test_records only from a stop at the rehearsal (ok true, pass false, failed_check rehearsal); leave it out.";
    }
    const k = body.kept_test_records;
    const objs = isPlain(k) ? k.objects : undefined;
    const goodObj = (o: unknown) => isPlain(o) && Object.keys(o).every((x) => x === "object" || x === "count")
      && typeof o.object === "string" && o.object.trim() !== ""
      && Number.isInteger(o.count) && (o.count as number) >= 1 && (o.count as number) <= 999_999_999;
    if (!isPlain(k) || Object.keys(k).some((x) => x !== "sandbox" && x !== "objects")
        || typeof k.sandbox !== "string" || !k.sandbox.trim()
        || !Array.isArray(objs) || objs.length < 1 || objs.length > 10 || !objs.every(goodObj)
        || new Set(objs.map((o) => (o as { object: string }).object.toLowerCase())).size !== objs.length) {
      return "kept_test_records must be exactly {sandbox, objects: [{object, count}]}: the rehearsal sandbox's alias, and 1 to 10 objects in clean-up order, each named once, count a whole number from 1 to 999,999,999. The old {count, sandbox} is refused.";
    }
    const orgs = req && Array.isArray(req.orgs) ? req.orgs : [];
    // As the database: any of the request's rehearsal sandboxes (cold review: not only the first).
    const rehearsals = orgs.filter((o) => isPlain(o) && o.role === "rehearsal" && o.org_type === "sandbox");
    if (rehearsals.length && !rehearsals.some((o) => o.alias === k.sandbox)) return "kept_test_records.sandbox must be the request's rehearsal sandbox.";
    // Each object is the request's operation.object, one of its operation.steps[].object (2.rp1 s30b: an insert-only
    // multi, with no operation.object and no rehearsal block) or a rehearsal.test_records object (case ignored).
    if (req) {
      const op = isPlain(req.operation) && typeof req.operation.object === "string" ? [req.operation.object] : [];
      const steps = isPlain(req.operation) && Array.isArray(req.operation.steps) ? req.operation.steps : [];
      const tr = isPlain(req.rehearsal) && Array.isArray(req.rehearsal.test_records) ? req.rehearsal.test_records : [];
      const named = (list: unknown[]) => list.filter((t) => isPlain(t) && typeof t.object === "string").map((t) => (t as { object: string }).object);
      const names = [...op, ...named(steps), ...named(tr)].map((m) => m.toLowerCase());
      const bad = (objs as { object: string }[]).find((o) => !names.includes(o.object.toLowerCase()));
      if (bad) return `kept_test_records: ${bad.object} is not the request's operation object, a step's object or a rehearsal.test_records object.`;
    }
  }
  // s38 (O25, 17.13): what a delete's or an upsert's pre-check read, its shape as runContract's readsProblem (the one
  // copy the page draws from): {knock_on_counts, undo_until} on a delete, {blank_fields} on an upsert. s51: no undelete.
  if (body.reads !== undefined) {
    if (kind !== "pre-check") return "reads is reported only by a pre-check's run.";
    if (body.ok !== true) return "reads comes only with ok true; a run that failed reports no reads.";
    // Without its link's request the run is refused for that anyway; with it, the operation decides the shape.
    if (request) {
      const op = isPlain(request.request) && isPlain(request.request.operation) ? request.request.operation.kind : undefined;
      const p = readsProblem(body.reads, op) as string | null;
      if (p) return p;
    }
  }
  // s36b (O24, 17.2): a delete page's run that succeeded reports what it deleted, as write; the outcome marks its kept
  // sets deleted only from a recorded outcome, so without write they would stay kept.
  if (kind === "write" && request?.base_page === "delete_test_data" && body.ok === true && !isPlain(body.write)) {
    return "a delete page's run that succeeded must report write: what it found and deleted, as a data operation's.";
  }
  // s40b: a removal page's run reports write.remove {removed, test_count, id_file}; one that succeeded must.
  const removal = kind === "write" && request?.base_page === "remove_temp_code";
  const rm = isPlain(body.write) ? body.write.remove : undefined;
  if (rm !== undefined && !removal) return "write.remove is reported only by a removal page's run.";
  if (removal && body.ok === true && rm === undefined) {
    return "a removal page's run that succeeded must report write.remove: {removed, test_count, id_file}.";
  }
  if (removal && rm !== undefined) {
    const p = removeResultProblem(rm) as string | null;
    if (p) return p;
    // Cold review: the Id file's state follows the page's steps.
    const steps = isPlain(request?.request) && Array.isArray(request!.request.steps)
      ? (request!.request.steps as unknown[]).map((s) => (isPlain(s) ? s.code : undefined)) : null;
    if (steps) {
      const r = rm as Record<string, unknown>;
      const idFile = r.id_file;
      const removed = r.removed as string[];
      const gone = (Array.isArray(r.already_gone) ? r.already_gone : []) as string[];
      // s43b (263): the Id file by its exact name, the logic run's; found already gone, it is none and in already_gone.
      const req = request!.request as Record<string, unknown>;
      const cls = isPlain(req.operation) && isPlain(req.operation.class) ? req.operation.class.name : undefined;
      const fileName = `dataop-ids:${String(cls ?? "?")}:${String(isPlain(req.removal_of) ? req.removal_of.run_tag ?? "?" : "?")}`;
      if ([...removed, ...gone].some((x) => x.startsWith("dataop-ids:") && x !== fileName)) {
        return `write.remove names the Id file ${fileName}, the logic run's, and no other Id file.`;
      }
      const fileGone = gone.includes(fileName);
      if (fileGone && !steps.includes("delete_id_file")) return "write.remove.already_gone names no Id file: this removal page has none to delete.";
      if (fileGone && idFile !== "none") return "write.remove.id_file must be none when the Id file was found already gone (its name in already_gone).";
      if (!fileGone && !steps.includes("delete_id_file") && idFile !== "none") return "write.remove.id_file must be none: this removal page has no Id file to delete.";
      if (!fileGone && steps.includes("delete_id_file") && idFile === "none") {
        return "write.remove.id_file must be deleted or left: this removal page deletes the Id file (none only with its name in already_gone, when it was found already gone).";
      }
      if (!steps.includes("remove_class") && [...removed, ...gone].some((x) => !x.startsWith("dataop-ids:"))) {
        return "write.remove.removed and write.remove.already_gone may name only the Id file: with only the Id file left, this page removes no class.";
      }
    }
  }
  // 2.rp1 (contract 6, Q52 and Q42): a data operation's write reports the records a resend leaves out, on its stop
  // (write.stopped.left_out) and on a resend's own outcome (write.resend); each exactly as the page draws it.
  const dataopWrite = kind === "write" && request?.base_page === "dataop";
  const ws = isPlain(body.write) ? body.write : null;
  const leftOut = ws && isPlain(ws.stopped) ? ws.stopped.left_out : undefined;
  if (leftOut !== undefined) {
    if (!dataopWrite) return "write.stopped.left_out is reported only by a data operation's write.";
    const p = leftOutProblem(leftOut, "write.stopped.left_out") as string | null;
    if (p) return p;
  }
  if (ws && ws.resend !== undefined) {
    if (!dataopWrite) return "write.resend is reported only by a data operation's write, on a resend.";
    const p = resendResultProblem(ws.resend, "write.resend") as string | null;
    if (p) return p;
  }
  return logicWriteProblem(body, kind, request);
}

/**
 * What an sf_run is, by 251's own rule (switchboard_record_run_evidence): the link's pre-check when it is the link's
 * rerun (rerun_action_id: "Run the pre-check and rehearsal again", or a write's correction Approve) or the link's
 * approval (action_id) on a request whose base_page is precheck; the data operation's write when it is the link's
 * approval on a request whose base_page is dataop or undo; s32 (item e): the check page's check when it is the link's
 * approval on a request whose base_page is check (consume sets action_id on a check page's Approve); anything else (an
 * action the link no longer names) is none of them, and records nothing.
 */
export type SfRunKind = "pre-check" | "write" | "check" | "other";
export function sfRunKind(actionId: string, link: Record<string, unknown>, request: Record<string, unknown>): SfRunKind {
  if (actionId === link.rerun_action_id) return "pre-check";
  if (actionId !== link.action_id) return "other";
  if (request.base_page === "precheck") return "pre-check";
  // s36b (O24, 17.2): the delete sandbox test data page writes, as a data operation does (259 keeps its outcome).
  // s40: so does the page that removes a logic run's kept class (its outcome is 261's).
  if (["dataop", "undo", "delete_test_data", "remove_temp_code"].includes(request.base_page as string)) return "write";
  if (request.base_page === "check") return "check";
  return "other";
}

/**
 * The SQLSTATEs 250's switchboard_store_run_sample and 251's switchboard_record_run_evidence raise for a refusal that
 * a retry can't change: P0002 (no such run, request or link), 23514 (a result or sample that doesn't fit, a run that
 * isn't an sf_run's), 55000 (not finished, not passed, a simulation, a voided or older link, not the link's pre-check,
 * finished before the correction, newer evidence in use, no valid checks for a sample). Anything else (a network or
 * connection error, a server error) is retried.
 */
export const FINAL_SQLSTATES = ["P0002", "23514", "55000"];
const FINAL_FIX: Record<string, string> = {
  P0002: "its run link or request is gone; queue the request again and approve its new link.",
  "23514": "the helper's result doesn't fit what the database records; fix the helper's report and run the pre-check again.",
  "55000": "the run page changed since this run was approved; reload the run page and run the pre-check again.",
};
/** s29: 256's pretend mismatch (55000) names "a pretend run" or "a pretend request"; reloading can't fix it. */
const PRETEND_MISMATCH = /a pretend (run|request)/;
const PRETEND_MISMATCH_FIX = "the run and its request disagree on pretend; queue the request again and approve its new link.";
const finalFix = (code: string, message: string) =>
  (code === "55000" && PRETEND_MISMATCH.test(message) ? PRETEND_MISMATCH_FIX : FINAL_FIX[code]);
/** 254's switchboard_record_run_outcome refusals: 22023 (not an object, over 64 KB; 258: a check's not {check}), P0002
 *  (no such run), 55000 (not a finished run its link approved on a data operation, undo or (258) check, a simulation,
 *  never started, another link's, a pretend mismatch). */
export const OUTCOME_FINAL_SQLSTATES = ["22023", "P0002", "55000"];
/** The function itself unreachable: PostgREST's no such function, undefined function, no permission. Noted, not retried. */
export const OUTCOME_MISSING_CODES = ["PGRST202", "42883", "42501"];
/**
 * sb3_runpages-w4p: a refused report's {report_refused} outcome is tried 3 times in all, waiting these between, on a
 * transient error (any but OUTCOME_FINAL_SQLSTATES and OUTCOME_MISSING_CODES, as recordOutcome's own retry): the
 * helper can't send it again, since a repeat after final() gets the 400 for a finished run.
 */
export const REPORT_REFUSED_WAITS_MS = [500, 1500];
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const sqlstateOf = (e: unknown) => (e && typeof e === "object" && typeof (e as { code?: unknown }).code === "string" ? (e as { code: string }).code : "");
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * The run of an sf_run. The link and its request are read first, to tell a pre-check from a write; then the result
 * goes on the run row without the sample (only {ok, exit_code?, pass?, checks?}; chat can read that row).
 * - A pre-check, passing with checks: switchboard_record_run_evidence, then the sample if one came (250 stores one
 *   only against valid evidence), both before the status, because a rerun's evidence must be recorded while its
 *   action is still consumed (contract 10c).
 * - A write: no evidence and no sample (251 refuses a data operation's own run); at its final status,
 *   switchboard_drop_run_sample by its own link's request_id. A failed drop doesn't fail the write: the run summary
 *   says so, and the 24-hour prune is the backstop.
 * A refusal with a FINAL_SQLSTATES code fails the run at once, naming the fix (422, retry: false). Any other failed
 * read or write is 503 {retry: true}, with the action still consumed, so the helper sends the same result again.
 *
 * A repeat never records twice: the run row is written only while unfinished (a retry reuses what it holds), the
 * evidence function records a run id once (already: true), the sample is one row per request (replaced, never added),
 * and once the status is set a repeat only answers already.
 */
async function sfRunResult(
  a: Picked["action"], r: NonNullable<Picked["run"]>, body: Record<string, unknown>, summary: string, exitCode: unknown,
  deps: Deps, now: number,
): Promise<Response> {
  const linkId = linkIdOf(a.payload);
  const ids = { action_id: a.id, run_id: r.id, link_id: linkId };
  const retry = (which: string, e: unknown) => json({
    ok: false, retry: true, ...ids, error: `${which}: ${messageOf(e)} — the run is kept; send the same result again.`,
  }, 503);
  if (!a.picked_up_at || !SF_RUN_MODES.includes(r.mode)) {
    return json({ ok: false, error: `this action is ${a.status} and no longer waiting for a result.` }, 409);
  }
  if (a.status !== "consumed") {
    const stored = r.result ?? {};
    if (r.finished_at && stored.timed_out !== true && (a.status === "succeeded" || a.status === "failed")) {
      // From the status too: an action failed by the stale check after a failed write says failed, never PASS.
      // s32: a check's run row keeps its check, so a repeat answers the check line, not a PASS or FAIL.
      const done = a.status === "succeeded" && stored.ok === true;
      return json({ ok: true, already: true, action_id: a.id, run_id: r.id, status: a.status, link_id: linkId,
                    line: done && isPlain(stored.check) && checkResultProblem(stored.check) === null
                      ? checkLine(linkId, stored.check, r.mode === "pretend")
                      : sfRunLine(linkId, done, stored.pass, r.mode === "pretend") });
    }
    return json({ ok: false, error: `this action is ${a.status} and no longer waiting for a result.` }, 409);
  }

  // Any other write that throws (the run row, the status) is retried too: every step is safe to repeat.
  try {
    return await sfRunRecord(a, r, body, summary, exitCode, deps, now, linkId, ids, retry);
  } catch (e) {
    return retry("runner", e);
  }
}

const noted = (summary: string, note: string) => summary.slice(0, MAX_SUMMARY - note.length) + note;

async function sfRunRecord(
  a: Picked["action"], r: NonNullable<Picked["run"]>, body: Record<string, unknown>, summary: string, exitCode: unknown,
  deps: Deps, now: number, linkId: string, ids: Record<string, string>, retry: (which: string, e: unknown) => Response,
): Promise<Response> {
  const finished_at = new Date(now).toISOString();
  const exit = exitCode === undefined ? {} : { exit_code: exitCode };
  const simulated = r.mode === "pretend";

  // The link and its request first, so the kind is known on every path, a refused report's included.
  let link: Record<string, unknown> | null;
  let request: Record<string, unknown> | null;
  try {
    link = linkId ? await deps.runLink(linkId, deps.userId) : null;
    request = link && typeof link.request_id === "string" ? await deps.runRequest(link.request_id, deps.userId) : null;
  } catch (e) {
    return retry("link", e);
  }
  const kind = link && request ? sfRunKind(a.id, link, request) : "other";
  let runSummary = blankIds(summary).slice(0, MAX_SUMMARY);
  let sampleDropped: number | null = null;
  // A write's sample goes at its final status, succeeded or failed; a failed drop is noted, never fatal.
  const drop = async (): Promise<string> => {
    if (kind !== "write") return "";
    try {
      const n = await deps.dropRunSample(link!.request_id as string);
      sampleDropped = typeof n === "number" ? n : 0;
      return "";
    } catch (e) {
      return ` (sample not dropped: ${blankIds(messageOf(e)).slice(0, 100)}; the 24-hour prune removes it)`;
    }
  };
  // s5: a write's outcome (254), from the helper's write object, goes on its request once the run row is finished;
  // never on the run row. 254's refusals are noted and don't undo the run; anything else is retried while `retrying`.
  const outcome: { reply: Record<string, unknown> | null; refused: string | null; error: string | null } = { reply: null, refused: null, error: null };
  // s32 (item e): a check's result goes the same way, as {check} (258), once sfRunReportProblem has passed its shape.
  // s40 (O36): a logic run's class_kept goes on its outcome beside the write (job and input are in the write already).
  // s41d: a write report refused for its shape is never sent as it stands (261 would refuse it, or keep a malformed
  // record of a real change). Its outcome is only {report_refused: why}: the write may have run, and the request says so.
  let refusedReport: string | null = null;
  const writeOutcome = (): unknown => {
    if (refusedReport !== null) {
      const refused: Record<string, unknown> = { report_refused: refusedReport.slice(0, 300) };
      // Cold review: on a logic run what is left is unknown, so it is assumed left (261's still_left reads both), and
      // the removal page's find_kept_class confirms what is really there; never a clean record of a class or file left.
      const cls = logicClassOf(request);
      if (request?.base_page === "dataop" && isLogicRequest(request) && typeof cls.name === "string") {
        refused.class_kept = { name: cls.name, why: "the runner refused this run's report, so what it left is unknown; confirm in production" };
        if (cls.input === "ids") refused.id_file = "left";
      }
      return refused;
    }
    // s42b: id_file none on ids input (a stop before upload_ids) goes as it stands; 262 takes it and still_left reads
    // no Id file. (s41d left it out while 261 took none on search input only.)
    const w = isPlain(body.class_kept) && sfRunReportProblem(body, kind, request) === null
      ? { ...(isPlain(body.write) ? body.write : {}), class_kept: body.class_kept } : body.write;
    // s43b (263): remove.already_gone goes as reported, the key left out when it is empty.
    if (isPlain(w) && isPlain(w.remove) && Array.isArray(w.remove.already_gone) && w.remove.already_gone.length === 0) {
      const { already_gone: _empty, ...remove } = w.remove;
      return { ...w, remove };
    }
    return w;
  };
  const outcomeOf = (): unknown => (kind === "write" ? writeOutcome()
    : kind === "check" && body.check !== undefined ? { check: body.check } : undefined);
  const recordOutcome = async (retrying: boolean): Promise<{ note: string; again?: Response }> => {
    const given = outcomeOf();
    if (given === undefined) return { note: "" };
    if (!isPlain(given)) return { note: " (outcome not recorded: the helper's write isn't an object)" };
    // sb3_runpages-w4p: a refused report's outcome is retried here, after a wait; any other is retried by the helper.
    const waits = !retrying && refusedReport !== null ? REPORT_REFUSED_WAITS_MS : [];
    for (let tried = 0; ; tried++) {
      try {
        outcome.reply = await deps.recordRunOutcome(r.id, given);
        return { note: "" };
      } catch (e) {
        const code = sqlstateOf(e);
        const msg = blankIds(messageOf(e)).slice(0, 100);
        if (OUTCOME_FINAL_SQLSTATES.includes(code)) {
          outcome.refused = code;
          return { note: ` (outcome refused (${code}): ${msg})` };
        }
        // 254 not applied, or its grant missing: retrying can't help, so the write isn't held for it.
        if (OUTCOME_MISSING_CODES.includes(code)) {
          outcome.error = code;
          return { note: ` (outcome not recorded (${code}): switchboard_record_run_outcome is missing or not granted)` };
        }
        if (retrying) return { note: "", again: retry("outcome", e) };
        if (tried < waits.length) {
          await (deps.wait ?? sleep)(waits[tried]);
          continue;
        }
        outcome.error = code || "error";
        if (waits.length) {
          // The error cut to 60 so the run's own reason keeps room in its 300 characters.
          return { note: ` (the refused report wasn't recorded on the request after ${waits.length + 1} tries (${outcome.error}): ${msg.slice(0, 60)}. The write may have run: check production before running it again.)` };
        }
        return { note: ` (outcome not recorded (${outcome.error}): ${msg})` };
      }
    }
  };
  const outcomeReply = () => ({ outcome: outcome.reply,
    ...(outcome.refused ? { outcome_refused: outcome.refused } : {}), ...(outcome.error ? { outcome_error: outcome.error } : {}) });
  const writeReply = () => (kind === "write" ? { sample_dropped: sampleDropped, ...outcomeReply() } : kind === "check" ? outcomeReply() : {});
  // Fail the run for good: the run row says why and the fix; the helper is told not to retry. `touch` false (s30, the
  // mode check) leaves the sample and the outcome alone: the run isn't this request's, so it may change neither.
  const final = async (why: string, kept: Record<string, unknown>, status = 422, touch = true) => {
    const reason = touch ? noted(why, await drop()) : why;
    // The mode check on a retry keeps the result the run already holds (s30 cold review): only the summary changes.
    await deps.finishRun(r.id, !touch && r.finished_at ? { summary: reason }
      : { summary: reason, result: { ...kept, ok: false }, finished_at: r.finished_at ?? finished_at });
    // The write may still have run, so its outcome is kept; here a failure to keep it is only noted.
    const { note } = touch ? await recordOutcome(false) : { note: "" };
    if (note) await deps.finishRun(r.id, { summary: noted(reason, note) });
    await deps.setStatus(a.id, "failed");
    return json({ ok: false, retry: false, error: why, ...ids, status: "failed", line: sfRunLine(linkId, false, undefined, simulated),
                  ...(touch ? writeReply() : {}) }, status);
  };

  // s30 (16.5): the run's mode must match its request's pretend, on every kind, before any evidence, sample or
  // outcome call. The database's 55000 (251, 254) stays the backstop.
  if (link && request && simulated !== (request.pretend === true)) {
    return final(`refused by the runner: a ${simulated ? "pretend" : "real"} run on a ${request.pretend === true ? "pretend" : "real"} request — ${PRETEND_MISMATCH_FIX}`,
      { ...exit, refused: "mode" }, 422, false);
  }

  // 7b.1 s9: a phase's findings, on its own phase only (a phase's run is kind "other": the link's action stays Start's).
  const problem = sfRunReportProblem(body, kind, request) ?? phaseFindingsProblem(body, phaseOf(a.payload));
  if (problem) {
    // A retry after a failed write keeps the result already on the run; only a first report is closed by its shape.
    if (r.finished_at) return json({ ok: false, error: problem, ...ids }, 400);
    // s32: a check in the wrong shape is refused before anything is stored: no outcome call for it.
    // s41d: a write's outcome is then only {report_refused} (writeOutcome).
    refusedReport = problem;
    return final(`refused by the runner: ${problem}`, exit, 400, kind !== "check");
  }
  // s32: failed_check (item b) goes on the run row, which is all switchboard_record_run_evidence reads; a check's
  // result (item e) too, so a repeat answers the check line.
  const result: Record<string, unknown> = r.finished_at ? (r.result ?? {}) : {
    ok: body.ok, ...exit,
    ...(typeof body.pass === "boolean" ? { pass: body.pass } : {}),
    ...(Array.isArray(body.checks) ? { checks: body.checks } : {}),
    ...(body.failed_check === "rehearsal" ? { failed_check: "rehearsal" } : {}),
    ...(kind === "check" && isPlain(body.check) ? { check: body.check } : {}),
    // s36b (O18): the kept TEST records go on the run row, which is all 259's switchboard_record_kept_test_records reads.
    ...(kind === "pre-check" && isPlain(body.kept_test_records) ? { kept_test_records: body.kept_test_records } : {}),
    // s38 (O25): what the pre-check read; a later migration (17.13) lets the preview show it.
    // Only when the request was there to check its shape against (cold review).
    ...(kind === "pre-check" && request && isPlain(body.reads) ? { reads: body.reads } : {}),
    // 7b.1 s9 (contract 7): the phases' findings, passed through to the page (the preview's deploy_count and
    // check_results read them from here, as switchboard_check_results_gone and switchboard_deploy_count_deployed do).
    ...(isPlain(body.deploy_count) ? { deploy_count: body.deploy_count } : {}),
    ...(isPlain(body.check_results) ? { check_results: body.check_results } : {}),
  };
  if (!link || !request) {
    return final(`sf_run ${a.id}: ${!link ? `no run link ${linkId}` : `run link ${linkId} has no request`} — queue the request again and approve its new link.`, result);
  }
  if (!r.finished_at) await deps.finishRun(r.id, { summary: runSummary, result, finished_at });

  const ok = result.ok === true;
  let evidence: Record<string, unknown> | null = null;
  let sampleStored = false;
  // s36b (O18, spec 17.1): the kept TEST records first, before the evidence, whose refusal can end the run through
  // final(): the records are in the sandbox either way. A refusal is noted; a missing function is noted, not retried;
  // anything else is retried (259 records a run once, so a repeat answers already).
  let keptTestRecords: Record<string, unknown> | null = null;
  if (kind === "pre-check" && isPlain(result.kept_test_records)) {
    try {
      keptTestRecords = await deps.recordKeptTestRecords(r.id);
    } catch (e) {
      const code = sqlstateOf(e);
      if (FINAL_SQLSTATES.includes(code)) {
        runSummary = noted(runSummary, ` (kept TEST records refused (${code}): ${blankIds(messageOf(e)).slice(0, 100)})`);
      } else if (OUTCOME_MISSING_CODES.includes(code)) {
        runSummary = noted(runSummary, ` (kept TEST records not recorded (${code}): switchboard_record_kept_test_records is missing or not granted)`);
      } else {
        return retry("kept TEST records", e);
      }
      await deps.finishRun(r.id, { summary: runSummary });
    }
  }
  // s32 (item b): a stop at the rehearsal keeps its passed production checks; 258 records them and voids the rehearsal.
  const keptChecks = kind === "pre-check" && ok && result.pass === false && result.failed_check === "rehearsal";
  if (kind === "pre-check" && ok && (result.pass === true || keptChecks) && Array.isArray(result.checks) && result.checks.length > 0) {
    try {
      evidence = await deps.recordRunEvidence(r.id);
    } catch (e) {
      const code = sqlstateOf(e);
      if (!FINAL_SQLSTATES.includes(code)) return retry("evidence", e);
      // 15.3: a refused kept-checks record is noted on the run, never final(): the run stays "done: FAIL".
      if (keptChecks) {
        runSummary = noted(runSummary, ` (kept checks refused (${code}): ${blankIds(messageOf(e)).slice(0, 100)})`);
        await deps.finishRun(r.id, { summary: runSummary });
      } else {
        return final(`evidence refused (${code}): ${blankIds(messageOf(e))} — ${finalFix(code, messageOf(e))}`, { ...result, refused: "evidence", sqlstate: code });
      }
    }
    // Only a passing pre-check's sample is kept; any other is dropped, never stored. Once the evidence is in, a
    // refused sample doesn't undo the run: it is noted, and the page shows no sample.
    if (result.pass === true && isPlain(body.sample)) {
      try {
        await deps.storeRunSample(link.request_id as string, body.sample);
        sampleStored = true;
      } catch (e) {
        const code = sqlstateOf(e);
        if (!FINAL_SQLSTATES.includes(code)) return retry("sample", e);
        runSummary = noted(runSummary, ` (sample refused (${code}): ${blankIds(messageOf(e)).slice(0, 100)})`);
        await deps.finishRun(r.id, { summary: runSummary });
      }
    }
  }
  // A write's outcome, succeeded or failed, before the drop and the status, so a retry still finds the action consumed.
  const kept = await recordOutcome(true);
  if (kept.again) return kept.again;
  if (kept.note) {
    runSummary = noted(runSummary, kept.note);
    await deps.finishRun(r.id, { summary: runSummary });
  }
  // 7b.1 s13 (item 3): a finished Check results run records no outcome, so the logic request's still_left is computed
  // again here, counting what it removed (the database decides whether it passed). Before the status, so a retry still
  // finds the action consumed. A refusal is noted; a missing function is noted, not retried; anything else is retried
  // (it only recomputes, so a repeat is safe).
  const checkResults = phaseOf(a.payload) === "check_results";
  let stillLeft: Record<string, unknown> | null = null;
  if (checkResults && deps.refreshStillLeft) {
    try {
      stillLeft = await deps.refreshStillLeft(r.id);
    } catch (e) {
      const code = sqlstateOf(e);
      if (FINAL_SQLSTATES.includes(code)) {
        runSummary = noted(runSummary, ` (still_left refused (${code}): ${blankIds(messageOf(e)).slice(0, 100)})`);
      } else if (OUTCOME_MISSING_CODES.includes(code)) {
        runSummary = noted(runSummary, ` (still_left not refreshed (${code}): switchboard_refresh_still_left is missing or not granted)`);
      } else {
        return retry("still_left", e);
      }
      await deps.finishRun(r.id, { summary: runSummary });
    }
  }
  const dropNote = await drop();
  if (dropNote) await deps.finishRun(r.id, { summary: noted(runSummary, dropNote) });
  const status = ok ? "succeeded" : "failed";
  await deps.setStatus(a.id, status);
  // s32 (item e): a check that succeeded answers checkLine; a failed one keeps "run <link id> failed".
  const line = kind === "check" && ok && isPlain(result.check)
    ? checkLine(linkId, result.check, simulated) : sfRunLine(linkId, ok, result.pass, simulated);
  return json({ ok: true, ...ids, run_kind: kind, status, line, evidence, sample_stored: sampleStored,
                ...(kind === "pre-check" && isPlain(result.kept_test_records) ? { kept_test_records: keptTestRecords } : {}),
                ...(checkResults ? { still_left: stillLeft } : {}),
                ...writeReply() });
}

/** The helper's report: closes the run and marks the action succeeded or failed. Only for a pick still waiting. */
async function handleResult(req: Request, deps: Deps, now: number): Promise<Response> {
  if (!pickupAuthorised(req, deps)) return json({ ok: false, error: "unauthorized" }, 401);
  const body = await readBody(req);
  const actionId = body?.action_id;
  const runId = body?.run_id;
  if (typeof actionId !== "string" || !actionId || typeof runId !== "string" || !runId) {
    return json({ ok: false, error: "action_id and run_id are required." }, 400);
  }
  if (typeof body?.ok !== "boolean") return json({ ok: false, error: "ok must be true or false." }, 400);
  const summary = typeof body?.summary === "string" ? body.summary.trim() : "";
  if (!summary || summary.length > MAX_SUMMARY || /[\r\n]/.test(summary)) {
    return json({ ok: false, error: `summary must be one line of at most ${MAX_SUMMARY} characters.` }, 400);
  }
  const exitCode = body?.exit_code;
  if (exitCode !== undefined && !Number.isInteger(exitCode)) return json({ ok: false, error: "exit_code must be an integer." }, 400);
  let output = typeof body?.output === "string" ? body.output.slice(-MAX_OUTPUT) : undefined;

  const picked = await deps.findPicked(actionId, runId);
  const a = picked?.action;
  const r = picked?.run;
  if (!a || a.user_id !== deps.userId || !isHelperKind(a.kind) || !r || r.action_id !== a.id) {
    return json({ ok: false, error: "no such picked action and run." }, 404);
  }
  // sb3_runner-r4q s4: an sf_run answers a repeat itself, and may retry its writes after the run is recorded.
  if (a.kind === "sf_run") return sfRunResult(a, r, body, summary, exitCode, deps, now);
  if (a.status !== "consumed" || !a.picked_up_at || r.mode !== "real" || r.finished_at) {
    return json({ ok: false, error: `this action is ${a.status} and no longer waiting for a result.` }, 409);
  }
  // dataop_link-k7d: an sf_dataquery's run keeps only {ok, exit_code?, query_counts, pass}, its summary scrubbed.
  if (a.kind === "sf_dataquery") return dataqueryResult(a, r.id, body, summary, exitCode, deps, now);
  // 7b.1 C3: the sf_datawrite and sf_dataop result handling is removed; neither is a helper kind now.
  // s89e: a read's rows went to /sf-result; its run keeps the summary only, never the window's output.
  if (a.kind === "sf_read") output = undefined;
  // 265 (O48): a read of several queries answers its chat line, "done: N of M queries" counted from its read log.
  const queries = a.kind === "sf_read" && Array.isArray(a.payload?.queries) ? (a.payload.queries as unknown[]).length : 0;
  // Never in the way of closing the run: a count that can't be read gives today's line.
  let ran: number | null = 0;
  if (queries && body.ok) {
    try {
      const n = await deps.sfQueriesRan(a.id);
      ran = n >= 0 && n <= queries ? n : null;
    } catch {
      ran = null;
    }
  }
  await deps.finishRun(r.id, {
    summary, result: { ok: body.ok, ...(exitCode === undefined ? {} : { exit_code: exitCode }), ...(output === undefined ? {} : { output }) },
    finished_at: new Date(now).toISOString(),
  });
  await deps.setStatus(a.id, body.ok ? "succeeded" : "failed");
  return json({ ok: true, action_id: a.id, run_id: r.id, status: body.ok ? "succeeded" : "failed",
                ...(queries ? { line: sfQueriesLine(a.id, body.ok === true, ran, queries) } : {}) });
}

/** The largest count an sf_dataquery reports, as the database's switchboard_runs_dataquery_result allows. */
export const MAX_QUERY_COUNT = 999_999_999;
const isQueryCount = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_QUERY_COUNT;

/**
 * Why an sf_dataquery report can't be kept, or null. query_counts: one whole number per payload query, in order;
 * required when ok, optional when not. pass: a boolean, required when ok.
 */
export function dataqueryReportProblem(payload: Record<string, unknown> | null | undefined, body: Record<string, unknown>): string | null {
  const queries = Array.isArray(payload?.queries) ? payload.queries.length : 0;
  const counts = body.query_counts;
  if (counts === undefined || counts === null) {
    return body.ok === true ? "an sf_dataquery that succeeded must report query_counts, one per query." : null;
  }
  if (!Array.isArray(counts)) return "query_counts must be a list of whole numbers, one per query.";
  if (counts.length !== queries) return `query_counts has ${counts.length} entries for ${queries} quer${queries === 1 ? "y" : "ies"}.`;
  if (!counts.every(isQueryCount)) return `every entry of query_counts must be a whole number from 0 to ${MAX_QUERY_COUNT.toLocaleString("en-US")}.`;
  if (body.ok === true && typeof body.pass !== "boolean") return "an sf_dataquery that succeeded must report pass, true or false.";
  if (body.pass !== undefined && body.pass !== null && typeof body.pass !== "boolean") return "pass must be true or false.";
  return null;
}

/**
 * The run of an sf_dataquery: only {ok, exit_code?, query_counts, pass} is kept, never output or anything else the
 * helper sent, and the summary loses any Ids or emails (blankIds). A report that doesn't fit closes the run as failed,
 * saying why, and is refused.
 */
async function dataqueryResult(
  a: Picked["action"], runId: string, body: Record<string, unknown>, summary: string, exitCode: unknown, deps: Deps, now: number,
): Promise<Response> {
  const finished_at = new Date(now).toISOString();
  const problem = dataqueryReportProblem(a.payload, body);
  if (problem) {
    await deps.finishRun(runId, {
      summary: `refused by the runner: ${problem}`.slice(0, MAX_SUMMARY),
      result: { ok: false, ...(exitCode === undefined ? {} : { exit_code: exitCode }) }, finished_at,
    });
    await deps.setStatus(a.id, "failed");
    return json({ ok: false, error: problem, action_id: a.id, run_id: runId, status: "failed" }, 400);
  }
  const counts = Array.isArray(body.query_counts) ? body.query_counts : undefined;
  const result: Record<string, unknown> = { ok: body.ok, ...(exitCode === undefined ? {} : { exit_code: exitCode }) };
  if (counts) result.query_counts = counts;
  if (typeof body.pass === "boolean") result.pass = body.pass;
  await deps.finishRun(runId, { summary: blankIds(summary).slice(0, MAX_SUMMARY), result, finished_at });
  await deps.setStatus(a.id, body.ok ? "succeeded" : "failed");
  return json({ ok: true, action_id: a.id, run_id: runId, status: body.ok ? "succeeded" : "failed" });
}

// 7b.1 C3: the sf_datawrite result (datawriteResult, datawriteReportProblem, datawriteLine) is removed.

const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

// ---------------------------------------------------------------------------
// s89e: a Salesforce read's rows (spec 10)
// ---------------------------------------------------------------------------

export const MAX_SF_ROWS = 1000;
const MAX_QUERY = 20000;
const MAX_SF_ERROR = 500;
/** Emails and Salesforce record or org ids out of a reason, as the helper's blankSf does. */
export const blankIds = (s: string): string => s
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
  .replace(/\b(?=[A-Za-z]*\d)[A-Za-z0-9]{15}(?:[A-Za-z0-9]{3})?\b/g, "[id]");
const isRow = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * The read window's rows, before the helper's /result. Stores them in switchboard_sf_results for at most 10 minutes
 * and logs the step; never touches the run, which /result closes, so the chat line still goes. A failed read stores
 * nothing and logs why.
 */
async function handleSfResult(req: Request, deps: Deps): Promise<Response> {
  if (!pickupAuthorised(req, deps)) return json({ ok: false, error: "unauthorized" }, 401);
  const body = await readBody(req);
  const actionId = body?.action_id;
  const runId = body?.run_id;
  if (typeof actionId !== "string" || !actionId || typeof runId !== "string" || !runId) {
    return json({ ok: false, error: "action_id and run_id are required." }, 400);
  }
  if (typeof body?.ok !== "boolean") return json({ ok: false, error: "ok must be true or false." }, 400);
  const summary = typeof body?.summary === "string" ? body.summary.trim() : "";
  if (!summary || summary.length > MAX_SUMMARY || /[\r\n]/.test(summary)) {
    return json({ ok: false, error: `summary must be one line of at most ${MAX_SUMMARY} characters.` }, 400);
  }

  const picked = await deps.findPicked(actionId, runId);
  const a = picked?.action;
  const r = picked?.run;
  if (!a || a.user_id !== deps.userId || a.kind !== "sf_read" || !r || r.action_id !== a.id) {
    return json({ ok: false, error: "no such picked sf_read action and run." }, 404);
  }
  if (a.status !== "consumed" || !a.picked_up_at || r.mode !== "real" || r.finished_at) {
    return json({ ok: false, error: `this action is ${a.status} and no longer waiting for a result.` }, 409);
  }

  const p = (a.payload ?? {}) as Record<string, unknown>;
  // 7b.1 s11 (contract 7b section 9): every read is {alias, production, queries: [{label, soql}]}. A read still
  // waiting in the old shape (a single read or a structured query) is refused; queue it again.
  const queries = p.queries;
  if (!Array.isArray(queries) || !queries.every((q) => isPlain(q) && typeof q.soql === "string")) {
    return json({ ok: false, error: "this read was queued in the old shape, before reads became SELECT queries; queue it again." }, 409);
  }
  return sfResultQueries(a, p, queries as Record<string, unknown>[], body, summary, deps);
}

/** A failed query's reason: Salesforce's status and error code only, never its message text, e.g. "400 INVALID_FIELD". */
export const SF_REASON = /^(?:[0-9]{3} )?[A-Z][A-Z0-9_]{1,79}$/;
const RESULT_KEYS = ["index", "label", "ok", "count", "rows", "truncated", "reason", "query"];

/** Why a /sf-result body can't be kept, or null (O46; 7b.1 s11: the only shape). */
export function sfResultsProblem(queries: Record<string, unknown>[], body: Record<string, unknown>): string | null {
  for (const k of ["level", "object", "objects", "rows", "count"]) {
    if (body[k] !== undefined) return `a read sends ${k} per query, in results, not at the top.`;
  }
  const res = body.results;
  if (body.ok === false) {
    return res === undefined ? null : "ok is false only when the helper refused before reading, so it sends no results.";
  }
  if (!Array.isArray(res) || res.length !== queries.length) {
    return `results must hold one entry per query: ${queries.length}.`;
  }
  const seen = new Set<number>();
  for (const x of res as unknown[]) {
    if (!isPlain(x)) return "each result must be {index, label, ok, count, rows, truncated, reason?}.";
    const bad = Object.keys(x).filter((k) => !RESULT_KEYS.includes(k));
    if (bad.length) return `a result does not take ${bad.join(", ")}.`;
    const i = x.index as number;
    if (!Number.isInteger(i) || i < 0 || i >= queries.length || seen.has(i)) {
      return `each result's index must be one of 0 to ${queries.length - 1}, once.`;
    }
    seen.add(i);
    const q = queries[i];
    if (x.label !== q.label) return `result ${i}'s label must be its query's, "${q.label}".`;
    if (typeof x.ok !== "boolean") return `result ${i}'s ok must be true or false.`;
    if (x.query !== undefined && typeof x.query !== "string") return `result ${i}'s query must be text.`;
    if (!x.ok) {
      if (typeof x.reason !== "string" || !SF_REASON.test(x.reason)) {
        return `result ${i}'s reason must be Salesforce's status and error code only (e.g. "400 INVALID_FIELD"), never its message.`;
      }
      if (x.rows !== undefined && !(Array.isArray(x.rows) && x.rows.length === 0)) return `result ${i} failed, so it has no rows.`;
      continue;
    }
    if (x.reason !== undefined) return `result ${i} ran, so it has no reason.`;
    if (!Array.isArray(x.rows) || !x.rows.every(isRow)) return `result ${i}'s rows must be a list of objects.`;
    if (!(Number.isInteger(x.count) && (x.count as number) >= 0)) return `result ${i}'s count must be a whole number.`;
    if (x.truncated !== undefined && typeof x.truncated !== "boolean") return `result ${i}'s truncated must be true or false.`;
  }
  return null;
}

/**
 * A read's results. One switchboard_sf_results row per query (one insert, all or none) and one switchboard_sf_read_log
 * row per query, with its label, the SELECT Alex approved, its count and its error. The run is untouched; /result
 * closes it. ok false: the helper refused before reading; nothing is stored.
 */
async function sfResultQueries(
  a: Picked["action"], p: Record<string, unknown>, queries: Record<string, unknown>[], body: Record<string, unknown>,
  summary: string, deps: Deps,
): Promise<Response> {
  const problem = sfResultsProblem(queries, body);
  if (problem) return json({ ok: false, error: problem }, 400);
  const alias = typeof p.alias === "string" && p.alias ? p.alias.slice(0, 80) : "?";
  // The approved soql, never the helper's echo: the log says what Alex approved.
  const logRow = (q: Record<string, unknown>, stage: "ran" | "failed", extra: Record<string, unknown>) => ({
    user_id: a.user_id, action_id: a.id, stage, org_alias: alias,
    label: typeof q.label === "string" ? q.label : null,
    query_text: (q.soql as string).slice(0, MAX_QUERY), row_count: null, error: null,
    ...extra,
  });

  if (!(await deps.sfReadsEnabled(a.user_id))) {
    const error = "refused: Salesforce reads are switched off (switchboard_settings.sf_reads_enabled).";
    await deps.logSfRead(queries.map((q) => logRow(q, "failed", { error })));
    return json({ ok: false, error }, 409);
  }
  if (!body.ok) {
    const reason = typeof body.reason === "string" && body.reason.trim() ? body.reason : summary;
    const error = blankIds(reason.replace(/\s+/g, " ").trim()).slice(0, MAX_SF_ERROR);
    await deps.logSfRead(queries.map((q) => logRow(q, "failed", { error })));
    return json({ ok: true, action_id: a.id, stored: false });
  }

  const results = (body.results as Record<string, unknown>[]).slice().sort((x, y) => (x.index as number) - (y.index as number));
  const stored = await deps.insertSfResult(results.map((x) => {
    const all = x.ok === true ? x.rows as Record<string, unknown>[] : [];
    return {
      user_id: a.user_id, action_id: a.id, query_index: x.index, label: x.label, ok: x.ok,
      reason: x.ok === true ? null : x.reason,
      rows: all.slice(0, MAX_SF_ROWS), row_count: x.ok === true ? x.count : 0,
      truncated: x.ok === true && (x.truncated === true || all.length > MAX_SF_ROWS),
    };
  }));
  if (stored.conflict) return json({ ok: false, error: "this action already has a stored result." }, 409);
  const ran = results.filter((x) => x.ok === true).length;
  // The results are stored: a failed log write is reported, never turned into an error the helper would resend into a
  // 409. /result then can't count N, and its line falls back to "sf <id> done".
  try {
    await deps.logSfRead(results.map((x) => {
      const q = queries[x.index as number];
      return x.ok === true ? logRow(q, "ran", { row_count: x.count }) : logRow(q, "failed", { error: x.reason });
    }));
  } catch (e) {
    return json({ ok: true, action_id: a.id, stored: true, queries: queries.length, ran,
                  log_error: blankIds(messageOf(e)).slice(0, MAX_SF_ERROR) });
  }
  return json({ ok: true, action_id: a.id, stored: true, queries: queries.length, ran });
}

/**
 * O48: the chat line of a read of several queries: "sf <id> done: N of M queries", N the ones that ran, or
 * "sf <id> failed". N unknown (the log couldn't be read or written): today's "sf <id> done".
 */
export const sfQueriesLine = (actionId: string, ok: boolean, ran: number | null, of: number): string =>
  !ok ? `sf ${actionId} failed` : ran === null ? `sf ${actionId} done` : `sf ${actionId} done: ${ran} of ${of} queries`;

const HELPER_ROUTES = new Set(["pickup", "result", "sf-result", "pending", "code-diff"]);

export async function handle(req: Request, deps: Deps, now = Date.now()): Promise<Response> {
  const route = new URL(req.url).pathname.replace(/\/+$/, "").split("/").pop() ?? "";
  const browser = RUN_ROUTES.has(route);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: browser ? CORS : {} });
  if (route !== "queue" && !browser && !HELPER_ROUTES.has(route)) return json({ ok: false, error: "not found." }, 404);
  if (req.method !== "POST") return json({ ok: false, error: "method not allowed; use POST." }, 405, browser);
  if (route === "pickup") return handlePickup(req, deps, now);
  if (route === "result") return handleResult(req, deps, now);
  if (route === "sf-result") return handleSfResult(req, deps);
  if (route === "pending") return handlePending(req, deps, now);
  if (route === "code-diff") return handleCodeDiff(req, deps);
  return browser ? handleRun(route, req, deps) : handleQueue(req, deps);
}
