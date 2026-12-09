// ============================================================================
// supabase/functions/_shared/tools/switchboard-runs.ts
//
// Switchboard 3 run pages, from Claude's side (sb3_pages-h6v B3). Spec: docs/technical-spec-sb3_pages-h6v.md 4.1,
// 4.3, 10a-10c. Each tool runs the page's own rules first (src/switchboard/runs/runContract.js, the one copy), then
// the 250/251 database function, whose refusal text comes back unchanged.
//
//   queue_switchboard_run_request   tier 2  queue a run request (no link, nothing runs; moves a pre-check's sample)
//   correct_switchboard_run_request tier 2  correct a request: new version, its checks and live links voided
//   issue_switchboard_run_link      tier 2  issue a request's (or its code review's) page link
//   record_switchboard_code_review  tier 2  record Claude's code review at one commit; older ones superseded
//
// Approval is only ever Alex's click on the page (switchboard-run-pages); none of these approves or runs anything.
// Database access ONLY through ctx.db.
// ============================================================================

import { defineTool } from "../platform.ts";
import { dbError, fail } from "./claude-notifications.ts";
import {
  EDIT_RERUNS, codeReviewProblems, manifestProblems, requestProblems, rerunManifestProblems,
} from "../../../../src/switchboard/runs/runContract.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// The database refusing (250/251): signed out, not found, refused by a link rule, a check or a bad value.
const REFUSALS = new Set(["28000", "P0002", "55000", "23514", "22023", "22P02"]);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/**
 * undo_of.request_id (O5), interrupted.request_id (O23, s30) and test_data_of.request_id (O24, s36b), trimmed and
 * lower-cased in place when text: 259 refuses an id in capitals.
 */
function lowerIds(r: Record<string, unknown>) {
  for (const k of ["undo_of", "interrupted", "test_data_of"]) {
    const o = r[k];
    if (isObject(o) && typeof o.request_id === "string") o.request_id = o.request_id.trim().toLowerCase();
  }
}

function requireUuid(tool: string, name: string, v: unknown): string {
  if (typeof v !== "string" || !UUID_RE.test(v.trim())) throw fail(tool, `\`${name}\` must be a UUID.`);
  return v.trim().toLowerCase();
}

/** The page's rules said no: every problem, each a sentence saying what to add or fix. Nothing reached the database. */
function refuseProblems(tool: string, problems: string[]): never {
  throw fail(tool, `refused before the database (${problems.length} problem${problems.length === 1 ? "" : "s"}): ${problems.join(" ")}`);
}

/**
 * s50 (spec 17.28.2, 17.28.3): a manifest refusal carries the request(s) to run `sb manifest` on, as JSON, so the
 * thread can build each manifest from exactly what will be stored. `parts` are [label, request] pairs.
 */
function manifestHelp(parts: [string, Record<string, unknown>][], keys: string[], withBase: boolean): string {
  const strip = (o: Record<string, unknown>) => {
    const { manifest: _m, rerun_manifest: _r, base_manifest: _b, ...rest } = o;
    return rest;
  };
  const shown = parts.map(([label, req]) => `${label}: ${JSON.stringify(strip(req))}`).join(" ");
  const cmd = withBase ? "`sb manifest request.json --base base.json`" : "`sb manifest request.json`";
  return ` ${shown} Save them as named, run ${cmd} and call again with what it prints as ${keys.map((k) => `request.${k}`).join(", ")}.`;
}

/** s50b: the alias of a request's rehearsal sandbox (role rehearsal), or null. */
function rehearsalAlias(req: unknown): string | null {
  const orgs = isObject(req) && Array.isArray(req.orgs) ? req.orgs : [];
  const o = orgs.find((x: unknown) => isObject(x) && x.role === "rehearsal") as Record<string, unknown> | undefined;
  return typeof o?.alias === "string" ? o.alias : null;
}
/**
 * s50b (data runs' question a): the rerun rehearses where the pre-check did, so a data operation's rehearsal sandbox
 * is its pre-check's. The database compares only the target org (263), so the tools check this one.
 */
async function samePrecheckSandbox(tool: string, db: any, r: Record<string, unknown>) {
  if (r.page !== "dataop" || typeof r.pre_check_request_id !== "string" || !rehearsalAlias(r)) return;
  const { data: pre, error } = await db.from("switchboard_run_requests").select("request").eq("id", r.pre_check_request_id).maybeSingle();
  if (error) throw dbError(tool, "reading the pre-check", error);
  const want = rehearsalAlias((pre as Record<string, unknown> | null)?.request);
  if (want && want !== rehearsalAlias(r)) {
    throw fail(tool, `refused before the database (1 problem): Fix orgs: the rehearsal sandbox is ${rehearsalAlias(r)}, but its pre-check rehearsed on ${want}; name ${want}, since "Run the pre-check and rehearsal again" rehearses there. No link was issued.`);
  }
}

/** The database function, its refusal passed through word for word. */
async function call(tool: string, what: string, db: any, fn: string, params: Record<string, unknown>) {
  const { data, error } = await db.rpc(fn, params);
  if (error) {
    if (REFUSALS.has(error.code ?? "")) throw fail(tool, `refused: ${error.message}`);
    throw dbError(tool, what, error);
  }
  return data;
}

export const queueSwitchboardRunRequestTool = defineTool({
  name: "queue_switchboard_run_request",
  // Tier 2, not 1: with pre_check_request_id it also updates an existing row (the pre-check's sample moves).
  tier: 2,
  tables: {
    // s36b: 259's queue reads switchboard_actions too (a second delete page while one runs).
    reads: ["switchboard_run_requests", "switchboard_run_links", "switchboard_run_samples", "switchboard_actions"],
    writes: ["switchboard_run_requests", "switchboard_run_samples"],
  },
  handler: async (args: Record<string, unknown>, ctx) => {
    const tool = "queue_switchboard_run_request";
    // s28 (O5) and s30 (O23): undo_of.request_id and interrupted.request_id are lower-cased, as pre_check_request_id
    // is; requestProblems then checks each is a lower-case uuid on its own page, and the queue (257; O23's in s31)
    // that it names the caller's own data operation.
    const r = args.request;
    if (!isObject(r)) throw fail(tool, "`request` must be the run request object (spec 4.1).");
    // The chat never supplies evidence or a sample: the pre-check's result does, in the database.
    if ("evidence" in r) throw fail(tool, "leave evidence out: only a pre-check's result records passed checks; on a data operation name the pre-check with pre_check_request_id.");
    if ("sample" in r) throw fail(tool, "leave the sample out: the pre-check stores it, and it moves with the checks to the data operation.");
    if (r.page === "correction") throw fail(tool, "a correction is made with correct_switchboard_run_request on the request it corrects.");
    if (r.pre_check_request_id !== undefined) {
      if (r.page !== "dataop") throw fail(tool, "only a data operation names its pre-check (pre_check_request_id).");
      requireUuid(tool, "pre_check_request_id", r.pre_check_request_id);
      r.pre_check_request_id = (r.pre_check_request_id as string).trim().toLowerCase();
    }
    lowerIds(r);
    // s28: pretend ({scenario}, with simulation) and the structured allows go on as sent; runContract checks their shape.
    // s50: requestProblems includes the module's manifests (manifestProblems). A data operation's rerun_manifest is
    // the module's whole pre-check, which `sb manifest` prints beside the manifest (s48g).
    const problems = requestProblems(r) as string[];
    if (problems.length) {
      // s48g: `sb manifest` on a data operation prints its rerun_manifest beside its manifest (cold review).
      if (r.page === "dataop" && problems.some((p) => /rerun_manifest/.test(p))) {
        throw fail(tool, `refused before the database (${problems.length} problem${problems.length === 1 ? "" : "s"}): ${problems.join(" ")}`
          + " Run `sb manifest` on the data operation itself: it prints manifest and rerun_manifest; set both on the request as printed.");
      }
      refuseProblems(tool, problems);
    }
    await samePrecheckSandbox(tool, ctx.db, r);
    return await call(tool, "queueing the request", ctx.db, "switchboard_queue_run_request", { p_request: r });
  },
});

export const correctSwitchboardRunRequestTool = defineTool({
  name: "correct_switchboard_run_request",
  tier: 2,
  tables: {
    reads: ["switchboard_run_requests", "switchboard_run_links", "switchboard_code_reviews"],
    writes: ["switchboard_run_requests", "switchboard_run_links", "switchboard_code_reviews"],
  },
  handler: async (args: Record<string, unknown>, ctx) => {
    const tool = "correct_switchboard_run_request";
    const requestId = requireUuid(tool, "request_id", args.request_id);
    const kind = args.edit_kind;
    if (typeof kind !== "string" || !Object.hasOwn(EDIT_RERUNS, kind)) {
      throw fail(tool, `\`edit_kind\` must be one of ${Object.keys(EDIT_RERUNS).join(", ")}.`);
    }
    if (EDIT_RERUNS[kind as keyof typeof EDIT_RERUNS] === "new_request") {
      throw fail(tool, `a change to the ${kind} needs a new request through diagnosis, not a correction. No link was issued.`);
    }
    const r = args.request;
    const changed = args.changed;
    if (!isObject(r)) throw fail(tool, "`request` must be the whole corrected request (spec 4.1).");
    if (!isObject(changed)) throw fail(tool, "`changed` must be {reason, items: [{what, old, new}]}.");
    if ("evidence" in r || "sample" in r) throw fail(tool, "a correction carries no evidence or sample.");
    if (typeof r.pre_check_request_id === "string") r.pre_check_request_id = r.pre_check_request_id.trim().toLowerCase();
    // s30: an echoed id in capitals matches what the queue stored, so the database's diff doesn't refuse it.
    lowerIds(r);
    // The page's rules on the request as it will be: its base page's rules (counts, undo, deadlines) for everything
    // but the steps; and for a kind that reruns a check, the correction page's rule that its steps are only what the
    // edit reruns. A wording or allowance edit keeps the request's own steps, checked on its base page.
    const { data: row, error: readError } = await ctx.db.from("switchboard_run_requests").select("page, base_page, request")
      .eq("id", requestId).maybeSingle();
    if (readError) throw dbError(tool, "reading the request", readError);
    if (!row) throw fail(tool, `refused: no such request: ${requestId}.`);
    const basePage = (row as Record<string, unknown>).base_page as string;
    const rowPage = (row as Record<string, unknown>).page as string;
    const reruns = EDIT_RERUNS[kind as keyof typeof EDIT_RERUNS] as string[];
    const withChange = { ...r, changed: { ...changed, edit_kind: kind } };
    const isStep = (p: string) => /^(Fix steps|Add steps)/.test(p);
    // s50: the manifests are checked below, on the request as it will be stored.
    const asBase = requestProblems({ ...withChange, page: basePage }, { manifest: false }) as string[];
    const problems = reruns.length
      ? [...asBase.filter((p) => !isStep(p)), ...(requestProblems({ ...withChange, page: "correction" }, { manifest: false }) as string[]).filter(isStep)]
      : asBase;
    if (problems.length) refuseProblems(tool, problems);
    // s50 (spec 17.28.2): the request as 266's switchboard_correct_run_request stores it. A kind that reruns a check
    // puts it on the correction page, keeping the request's own steps as base_steps (the first correction's, on a
    // correction page already); a wording or allows edit keeps the row's page, and on a correction page its kept
    // base_steps and base_manifest (the call's base_manifest when it sends one). The database adds the rest.
    const rowReq = isObject((row as Record<string, unknown>).request) ? (row as Record<string, unknown>).request as Record<string, unknown> : {};
    const { id: _i, version: _v, corrected_at: _c, evidence: _e, base_steps: _bs, base_phases: _bp, ...sent } = r;
    const kept = rowPage === "correction"
      ? { ...(rowReq.base_steps !== undefined ? { base_steps: rowReq.base_steps } : {}), ...(rowReq.base_phases !== undefined ? { base_phases: rowReq.base_phases } : {}) }
      : { ...(rowReq.steps !== undefined ? { base_steps: rowReq.steps } : {}), ...(rowReq.phases !== undefined ? { base_phases: rowReq.phases } : {}) };
    const pretend = rowReq.pretend !== undefined ? { pretend: rowReq.pretend } : {};
    let stored: Record<string, unknown>;
    if (reruns.length) {
      stored = { ...sent, page: "correction", changed: withChange.changed, ...kept, ...pretend };
    } else {
      const { base_manifest: bm, ...rest } = sent;
      const baseManifest = bm !== undefined && bm !== null ? bm : rowReq.base_manifest;
      stored = { ...rest, page: rowPage, changed: withChange.changed,
        ...(rowPage === "correction" ? { ...kept, ...(baseManifest !== undefined ? { base_manifest: baseManifest } : {}) } : {}), ...pretend };
    }
    // s50b (cold review): a data operation queued before s50b has no rehearsal sandbox, and 266 lets only an edit that
    // reruns the rehearsal add one; say so plainly rather than ask for a change the database refuses.
    const dataopReq = stored.page === "dataop" ? stored : stored.page === "correction" && basePage === "dataop" ? { ...stored, page: "dataop" } : null;
    if (dataopReq && !rehearsalAlias(dataopReq)) {
      throw fail(tool, `refused before the database (1 problem): this data operation names no rehearsal sandbox, which its rerun needs; only an edit that runs the rehearsal again (value, file, field, records_filter, sandbox_filter, code) may add its pre-check's one to orgs, or queue the data operation again naming it, from the same pre-check. No link was issued.`);
    }
    if (dataopReq) await samePrecheckSandbox(tool, ctx.db, dataopReq);
    const mp = manifestProblems(stored) as string[];
    // On the correction page: the request it returns to (switchboard_record_run_evidence), which a data operation's
    // rerun_manifest must fit too.
    let back: Record<string, unknown> | null = null;
    if (stored.page === "correction") {
      const { base_steps: steps, base_phases: phases, base_manifest: manifest, ...restBack } = stored;
      back = { ...restBack, page: basePage, ...(steps !== undefined ? { steps } : {}), ...(phases !== undefined ? { phases } : {}), ...(manifest !== undefined ? { manifest } : {}) };
      if (basePage === "dataop") mp.push(...(rerunManifestProblems(back) as string[]));
      // s50b (data runs' question b): rerun_manifest goes back onto a data operation; any other base page has no rerun.
      else if (stored.rerun_manifest !== undefined) {
        mp.push(`Leave rerun_manifest out: this correction returns to a ${basePage} page, which has no rerun. No link was issued.`);
      }
    }
    if (mp.length) {
      // The module reads a correction's base page from base_page, and builds the three manifests in one call:
      // `sb manifest <stored> --base <returns-to>` (cold review).
      const keys = ["manifest", ...(back ? ["base_manifest"] : []), ...(stored.page === "dataop" || (back && basePage === "dataop") ? ["rerun_manifest"] : [])];
      const parts: [string, Record<string, unknown>][] = [["request.json, the request as it will be stored", { ...stored, base_page: basePage }]];
      if (back) parts.push([`base.json, the ${basePage} request it returns to`, back]);
      throw fail(tool, `refused before the database (${mp.length} problem${mp.length === 1 ? "" : "s"}): ${mp.join(" ")}${manifestHelp(parts, keys, back !== null)}`);
    }
    return await call(tool, "correcting the request", ctx.db, "switchboard_correct_run_request",
      { p_request_id: requestId, p_edit_kind: kind, p_request: r, p_changed: changed });
  },
});

export const issueSwitchboardRunLinkTool = defineTool({
  name: "issue_switchboard_run_link",
  tier: 2,
  tables: {
    // 2.rp1: a resend link reads the stop it resends (switchboard_resend_stop: the request's runs and actions).
    reads: ["switchboard_run_requests", "switchboard_run_links", "switchboard_code_reviews", "switchboard_settings", "switchboard_actions", "switchboard_runs"],
    writes: ["switchboard_run_links"],
  },
  handler: async (args: Record<string, unknown>, ctx) => {
    const tool = "issue_switchboard_run_link";
    const requestId = requireUuid(tool, "request_id", args.request_id);
    const reviewId = args.review_id === undefined || args.review_id === null ? null : requireUuid(tool, "review_id", args.review_id);
    // 2.rp1 (contract revision 19): resend true issues a resend link, on a data operation that stopped before its write
    // with a fresh count; Alex types that count on its page. Never with review_id.
    if (args.resend !== undefined && args.resend !== null && typeof args.resend !== "boolean") throw fail(tool, "`resend` must be true or false.");
    const resend = args.resend === true;
    if (resend && reviewId) throw fail(tool, "a resend link is not a code review link: leave review_id out. No link was issued.");
    return await call(tool, "issuing the link", ctx.db, "switchboard_issue_run_link",
      { p_request_id: requestId, p_review_id: reviewId, p_resend: resend });
  },
});

export const recordSwitchboardCodeReviewTool = defineTool({
  name: "record_switchboard_code_review",
  tier: 2,
  tables: { reads: ["switchboard_run_requests"], writes: ["switchboard_code_reviews"] },
  handler: async (args: Record<string, unknown>, ctx) => {
    const tool = "record_switchboard_code_review";
    const requestId = requireUuid(tool, "request_id", args.request_id);
    const review = args.review;
    if (!isObject(review)) throw fail(tool, "`review` must be the code review object (spec 4.3).");
    // Alex's side (status, acknowledgements, answers) is the page's, never Claude's.
    for (const k of ["status", "acknowledged", "acks", "answers", "superseded_by"]) {
      if (k in review) throw fail(tool, `leave ${k} out: only Alex's answer on the review page sets it.`);
    }
    // 7b.1 s9 (contract 11): the diff at commit_full is the desktop helper's (POST /code-diff), never Claude's.
    for (const k of ["diff", "base_commit", "diff_sha256", "diff_at"]) {
      if (k in review) throw fail(tool, `leave ${k} out: the desktop helper sends it, from git at commit_full.`);
    }
    const problems = codeReviewProblems(review) as string[];
    if (problems.length) refuseProblems(tool, problems);
    const out = await call(tool, "recording the review", ctx.db, "switchboard_record_code_review", { p_request_id: requestId, p_review: review });
    // 2.rp1 (hub m80, 2.dp1): extension 1.2.52 wakes the helper, which then sends the diff, when the chat posts this
    // line alone: the review's id in lower case, no full stop.
    if (isObject(out) && typeof out.review_id === "string") {
      return { ...out, next_step: `Post this line alone in the chat, exactly, so the desktop helper sends the diff: review ${out.review_id.toLowerCase()} recorded` };
    }
    return out;
  },
});
