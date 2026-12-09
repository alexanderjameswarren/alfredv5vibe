// switchboard-run-pages: routing, refusals, the database's refusal text passed through, the note cap, simulations
// marked and the review answers, against fake dependencies (no network). The helper's routes are gone (option A, s12).
// Run: node --experimental-strip-types --test supabase/functions/switchboard-run-pages/core.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { handle, lineText, NO_DIFF_YET, resultLine } from "./core.ts";

const USER = "26f0707f-b586-4a3e-841c-8c313d6ab1e5";
const TOKEN = "a".repeat(64);
const LINK = "0b6c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3";
const READY = { answer: "running", panel: true, helper: true, extension_version: "1.3.0" };

function fakes(over = {}) {
  const calls = { rpc: [], answers: [] };
  const deps = {
    userId: USER,
    authUser: async (jwt) => (jwt === "good" ? USER : jwt === "other" ? "someone-else" : null),
    rpcAsUser: async (jwt, fn, args) => {
      calls.rpc.push({ jwt, fn, args });
      if (fn === "switchboard_run_preview") return { data: { link_id: LINK, request: { simulation: false }, review: null }, error: null };
      if (fn === "switchboard_consume_run_link") return { data: { consumed: true, simulated: false, link_id: LINK, mode: args.p_mode, action_id: "act-1" }, error: null };
      if (fn === "switchboard_retry_run") return { data: { resent: true, link_id: LINK, action_id: "act-2" }, error: null };
      if (fn === "switchboard_cancel_run_link") return { data: { cancelled: true, link_id: LINK, reason: args.p_reason }, error: null };
      return { data: null, error: { message: "unexpected", code: "XX000" } };
    },
    answerReview: async (id, patch) => (calls.answers.push({ id, patch }), true),
    now: () => new Date("2026-11-23T15:00:00.000Z"),
    ...over,
  };
  return { deps, calls };
}

const post = (route, body, headers = {}) => new Request(`https://x.example/functions/v1/switchboard-run-pages/${route}`, {
  method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body),
});
const asAlex = { authorization: "Bearer good" };
const read = async (res) => ({ status: res.status, body: await res.json() });

test("routing: unknown routes 404, GET 405, OPTIONS gets CORS on the page routes", async () => {
  const { deps } = fakes();
  assert.equal((await handle(post("nope", {}), deps)).status, 404);
  assert.equal((await handle(new Request("https://x.example/functions/v1/switchboard-run-pages/preview"), deps)).status, 405);
  const opt = await handle(new Request("https://x.example/functions/v1/switchboard-run-pages/approve", { method: "OPTIONS" }), deps);
  assert.equal(opt.status, 204);
  assert.equal(opt.headers.get("access-control-allow-origin"), "*");
});

test("the helper's old routes are gone (option A, s12): /evidence and /sample are 404, with or without a key", async () => {
  const { deps, calls } = fakes();
  for (const route of ["evidence", "sample"]) {
    for (const headers of [{}, asAlex, { "x-switchboard-pickup-key": "k".repeat(48) }]) {
      assert.equal((await handle(post(route, { link_id: LINK }, headers), deps)).status, 404);
    }
    assert.equal((await handle(new Request(`https://x.example/functions/v1/switchboard-run-pages/${route}`, { method: "OPTIONS" }), deps)).status, 404);
  }
  assert.equal(calls.rpc.length + calls.answers.length, 0);
});

test("no route works without a valid JWT of Alex's; nothing reaches the database", async () => {
  for (const route of ["preview", "approve", "rerun", "resend", "deploy-count", "check-results", "cancel", "review"]) {
    for (const headers of [{}, { authorization: "Bearer bad" }, { authorization: "Bearer other" }, { authorization: "good" }]) {
      const { deps, calls } = fakes();
      const { status, body } = await read(await handle(post(route, { token: TOKEN }, headers), deps));
      assert.equal(status, 401, `${route} ${JSON.stringify(headers)}`);
      assert.deepEqual(body, { ok: false, error: "unauthorized" });
      assert.equal(calls.rpc.length, 0);
    }
  }
});

test("bad input is refused before any call", async () => {
  const { deps, calls } = fakes();
  assert.equal((await handle(post("preview", { token: "short" }, asAlex), deps)).status, 400);
  assert.equal((await handle(post("approve", { token: TOKEN }, asAlex), deps)).status, 400);
  assert.equal((await handle(post("approve", { token: TOKEN, fingerprint: "f", count: 1.5 }, asAlex), deps)).status, 400);
  assert.equal((await handle(post("cancel", { token: TOKEN, reason: 5 }, asAlex), deps)).status, 400);
  assert.equal((await handle(new Request("https://x.example/f/preview", { method: "POST", headers: asAlex, body: "[" }), deps)).status, 400);
  assert.equal(calls.rpc.length, 0);
});

test("approve and rerun call consume with Alex's JWT, the page's values and only the desktop's own keys", async () => {
  const { deps, calls } = fakes();
  const a = await read(await handle(post("approve", { token: TOKEN, fingerprint: "fp", count: 45, desktop: { ...READY, extra: "x" } }, asAlex), deps));
  assert.equal(a.status, 200);
  assert.equal(a.body.line, `run ${LINK}`);
  assert.deepEqual(calls.rpc[0], { jwt: "good", fn: "switchboard_consume_run_link",
    args: { p_token: TOKEN, p_fingerprint: "fp", p_desktop: READY, p_count: 45, p_mode: "approve" } });
  const r = await read(await handle(post("rerun", { token: TOKEN, fingerprint: "fp", desktop: READY, count: 99 }, asAlex), deps));
  assert.equal(r.body.mode, "rerun");
  assert.equal(calls.rpc[1].args.p_count, null);
});

test("a correction's Approve (as_rerun) posts run <id> reruns; the expired rerun and a write keep the bare line", async () => {
  const reply = (mode, asRerun) => fakes({
    rpcAsUser: async () => ({ data: { consumed: true, simulated: false, link_id: LINK, mode, action_id: LINK, as_rerun: asRerun }, error: null }),
  }).deps;
  const body = { token: TOKEN, fingerprint: "fp", desktop: READY, count: 45 };
  assert.equal((await read(await handle(post("approve", body, asAlex), reply("approve", true)))).body.line, `run ${LINK} reruns`);
  assert.equal((await read(await handle(post("approve", body, asAlex), reply("approve", false)))).body.line, `run ${LINK}`);
  assert.equal((await read(await handle(post("rerun", body, asAlex), reply("rerun", true)))).body.line, `run ${LINK}`);
});

test("the database's refusal comes back word for word, with a status from its code", async () => {
  const message = "switchboard_consume_run_link: the checks expired at 2026-11-22; run the pre-check and rehearsal again. Nothing was approved.";
  for (const [code, status] of [["55000", 409], ["P0002", 404], ["28000", 401], ["23514", 400]]) {
    const { deps } = fakes({ rpcAsUser: async () => ({ data: null, error: { message, code } }) });
    const { status: s, body } = await read(await handle(post("approve", { token: TOKEN, fingerprint: "fp", desktop: READY, count: 45 }, asAlex), deps));
    assert.equal(s, status);
    assert.equal(body.error, message);
    assert.equal(body.ok, false);
  }
});

test("a simulated run is accepted and marked; its line says SIMULATION", async () => {
  const { deps } = fakes({
    rpcAsUser: async () => ({ data: { consumed: true, simulated: true, link_id: LINK, mode: "approve", action_id: null }, error: null }),
  });
  const { body } = await read(await handle(post("approve", { token: TOKEN, fingerprint: "fp", desktop: READY, count: 45 }, asAlex), deps));
  assert.equal(body.simulated, true);
  assert.equal(body.line, `SIMULATION run ${LINK}`);
});

test("Don't run: the note is one line, capped at 200 with …, and the line carries it", async () => {
  const { deps, calls } = fakes();
  const { body } = await read(await handle(post("cancel", { token: TOKEN, reason: `${"x ".repeat(150)}\nend` }, asAlex), deps));
  const sent = calls.rpc.find((c) => c.fn === "switchboard_cancel_run_link").args.p_reason;
  assert.ok(sent.length <= 200 && sent.endsWith("…") && !sent.includes("\n"));
  assert.equal(body.line, `run ${LINK} cancelled: ${sent}`);
  const { deps: d2, calls: c2 } = fakes();
  const bare = await read(await handle(post("cancel", { token: TOKEN }, asAlex), d2));
  assert.equal(c2.rpc.find((c) => c.fn === "switchboard_cancel_run_link").args.p_reason, null);
  assert.equal(bare.body.line, `run ${LINK} cancelled`);
});

test("resend reads the preview, calls switchboard_retry_run and keeps the link id in its line", async () => {
  const { deps, calls } = fakes();
  const { body } = await read(await handle(post("resend", { token: TOKEN, fingerprint: "fp", desktop: READY }, asAlex), deps));
  assert.deepEqual(calls.rpc.map((c) => c.fn), ["switchboard_run_preview", "switchboard_retry_run"]);
  assert.equal(body.line, `run ${LINK} resent`);
  assert.equal(body.simulated, false);
  assert.equal(body.pretend, false);
  assert.equal(calls.rpc[1].args.p_count, null);
});

test("7b.1 s7 option B: resend with a retyped count passes p_count (2.rp1: retry_run refuses it) and says the count; a bad count is refused", async () => {
  const { deps, calls } = fakes();
  const { body } = await read(await handle(post("resend", { token: TOKEN, fingerprint: "fp", desktop: READY, count: 38 }, asAlex), deps));
  assert.deepEqual(calls.rpc.map((c) => c.fn), ["switchboard_run_preview", "switchboard_retry_run"]);
  assert.equal(calls.rpc[1].args.p_count, 38);
  assert.equal(body.line, `run ${LINK} resent at count 38`);
  for (const count of [1.5, -1, "38", 1_000_000_000]) {
    const { deps: d2, calls: c2 } = fakes();
    assert.equal((await handle(post("resend", { token: TOKEN, fingerprint: "fp", desktop: READY, count }, asAlex), d2)).status, 400);
    assert.equal(c2.rpc.length, 0);
  }
});

test("2.rp1: on a resend link (the preview's link.resend_of), a count goes to switchboard_resend_run_link; without one, retry_run", async () => {
  const resendFakes = () => {
    const calls = { rpc: [] };
    return { ...fakes({
      rpcAsUser: async (jwt, fn, args) => {
        calls.rpc.push({ fn, args });
        if (fn === "switchboard_run_preview") return { data: { link_id: LINK, request: { simulation: false }, link: { resend_of: "act-0" } }, error: null };
        if (fn === "switchboard_resend_run_link") return { data: { resent: true, link_id: LINK, action_id: "act-3", count: args.p_count }, error: null };
        if (fn === "switchboard_retry_run") return { data: { resent: true, link_id: LINK, action_id: "act-2" }, error: null };
        return { data: null, error: { message: "unexpected", code: "XX000" } };
      },
    }), calls };
  };
  const a = resendFakes();
  const { body } = await read(await handle(post("resend", { token: TOKEN, fingerprint: "fp", desktop: READY, count: 43 }, asAlex), a.deps));
  assert.deepEqual(a.calls.rpc.map((c) => c.fn), ["switchboard_run_preview", "switchboard_resend_run_link"]);
  assert.deepEqual(a.calls.rpc[1].args, { p_token: TOKEN, p_fingerprint: "fp", p_desktop: READY, p_count: 43 });
  assert.equal(body.line, `run ${LINK} resent at count 43`);
  assert.equal(body.action_id, "act-3");
  // A resend link's own run that never started is resent unchanged, by retry_run.
  const b = resendFakes();
  await handle(post("resend", { token: TOKEN, fingerprint: "fp", desktop: READY }, asAlex), b.deps);
  assert.deepEqual(b.calls.rpc.map((c) => c.fn), ["switchboard_run_preview", "switchboard_retry_run"]);
  // The resend function's refusal comes back unchanged.
  const c = fakes({ rpcAsUser: async (jwt, fn) => fn === "switchboard_run_preview"
    ? { data: { link_id: LINK, request: { simulation: false }, link: { resend_of: "act-0" } }, error: null }
    : { data: null, error: { message: "switchboard_resend_run_link: the count typed (45) is not the fresh count (43). Nothing was resent.", code: "55000" } } });
  const refused = await read(await handle(post("resend", { token: TOKEN, fingerprint: "fp", desktop: READY, count: 45 }, asAlex), c.deps));
  assert.equal(refused.body.ok, false);
  assert.equal(refused.body.error, "switchboard_resend_run_link: the count typed (45) is not the fresh count (43). Nothing was resent.");
});

test("7b.1 s7 Check results: consume with p_mode check_results and no count; the line says check results", async () => {
  const { deps, calls } = fakes();
  const { status, body } = await read(await handle(post("check-results", { token: TOKEN, fingerprint: "fp", desktop: READY, count: 9 }, asAlex), deps));
  assert.equal(status, 200);
  assert.deepEqual(calls.rpc.map((c) => c.fn), ["switchboard_consume_run_link"]);
  assert.deepEqual(calls.rpc[0].args, { p_token: TOKEN, p_fingerprint: "fp", p_desktop: READY, p_count: null, p_mode: "check_results" });
  assert.equal(body.line, `run ${LINK} check results`);
  const sim = fakes({ rpcAsUser: async () => ({ data: { consumed: true, simulated: true, link_id: LINK, mode: "check_results", action_id: null }, error: null }) }).deps;
  assert.equal((await read(await handle(post("check-results", { token: TOKEN, fingerprint: "fp", desktop: READY }, asAlex), sim))).body.line, `SIMULATION run ${LINK} check results`);
  const { deps: d3, calls: c3 } = fakes();
  assert.equal((await handle(post("check-results", { token: TOKEN }, asAlex), d3)).status, 400);
  assert.equal(c3.rpc.length, 0);
});

test("7b.1 s8 Deploy and count: consume with p_mode deploy_count and no count; the line says deploy and count", async () => {
  const { deps, calls } = fakes();
  const { status, body } = await read(await handle(post("deploy-count", { token: TOKEN, fingerprint: "fp", desktop: READY, count: 9 }, asAlex), deps));
  assert.equal(status, 200);
  assert.deepEqual(calls.rpc.map((c) => c.fn), ["switchboard_consume_run_link"]);
  assert.deepEqual(calls.rpc[0].args, { p_token: TOKEN, p_fingerprint: "fp", p_desktop: READY, p_count: null, p_mode: "deploy_count" });
  assert.equal(body.line, `run ${LINK} deploy and count`);
  const sim = fakes({ rpcAsUser: async () => ({ data: { consumed: true, simulated: true, link_id: LINK, mode: "deploy_count", action_id: null }, error: null }) }).deps;
  assert.equal((await read(await handle(post("deploy-count", { token: TOKEN, fingerprint: "fp", desktop: READY }, asAlex), sim))).body.line, `SIMULATION run ${LINK} deploy and count`);
  const { deps: d3, calls: c3 } = fakes();
  assert.equal((await handle(post("deploy-count", { token: TOKEN }, asAlex), d3)).status, 400);
  assert.equal(c3.rpc.length, 0);
});

// s28: a pretend request (256) is a simulation carrying request.pretend; its lines start SIMULATION.
const pretendFakes = (preview, extra = {}) => fakes({
  rpcAsUser: async (jwt, fn, args) => {
    if (fn === "switchboard_run_preview") return { data: { link_id: LINK, request: preview, review: null }, error: null };
    if (fn === "switchboard_retry_run") return { data: { resent: true, link_id: LINK, action_id: "act-2" }, error: null };
    if (fn === "switchboard_cancel_run_link") return { data: { cancelled: true, link_id: LINK, reason: args.p_reason }, error: null };
    if (fn === "switchboard_consume_run_link") return { data: extra.consume, error: null };
    return { data: null, error: { message: "unexpected", code: "XX000" } };
  },
}).deps;

test("s28: a pretend resend and cancel carry simulated and pretend, their lines SIMULATION", async () => {
  const deps = pretendFakes({ simulation: true, pretend: { scenario: "count_ok" } });
  const resend = await read(await handle(post("resend", { token: TOKEN, fingerprint: "fp", desktop: READY }, asAlex), deps));
  assert.equal(resend.body.line, `SIMULATION run ${LINK} resent`);
  assert.equal(resend.body.simulated, true);
  assert.equal(resend.body.pretend, true);
  const cancel = await read(await handle(post("cancel", { token: TOKEN, reason: "no" }, asAlex), deps));
  assert.equal(cancel.body.line, `SIMULATION run ${LINK} cancelled: no`);
  assert.equal(cancel.body.pretend, true);
});

test("s28: a pretend Approve passes consume's simulated and pretend on; its line, and a correction's reruns, start SIMULATION", async () => {
  const consume = { consumed: true, simulated: true, pretend: true, link_id: LINK, mode: "approve", action_id: "act-1" };
  const deps = pretendFakes({ simulation: true, pretend: { scenario: "count_ok" } }, { consume });
  const a = await read(await handle(post("approve", { token: TOKEN, fingerprint: "fp", desktop: READY }, asAlex), deps));
  assert.equal(a.body.line, `SIMULATION run ${LINK}`);
  assert.equal(a.body.pretend, true);
  const d2 = pretendFakes({ simulation: true, pretend: { scenario: "count_ok" } }, { consume: { ...consume, as_rerun: true } });
  assert.equal((await read(await handle(post("approve", { token: TOKEN, fingerprint: "fp", desktop: READY }, asAlex), d2))).body.line,
    `SIMULATION run ${LINK} reruns`);
});

test("s28: a resend whose preview is refused resends nothing, the refusal word for word", async () => {
  const { deps, calls } = fakes({
    rpcAsUser: async (jwt, fn) => (calls.rpc.push({ fn }), { data: null, error: { message: "switchboard_run_preview: no such link.", code: "P0002" } }),
  });
  const { status, body } = await read(await handle(post("resend", { token: TOKEN, fingerprint: "fp", desktop: READY }, asAlex), deps));
  assert.equal(status, 404);
  assert.equal(body.error, "switchboard_run_preview: no such link.");
  assert.deepEqual(calls.rpc.map((c) => c.fn), ["switchboard_run_preview"]);
});

test("s28: a plain simulation's cancel is not pretend; a real one's line is unchanged", async () => {
  const sim = await read(await handle(post("cancel", { token: TOKEN }, asAlex), pretendFakes({ simulation: true })));
  assert.equal(sim.body.line, `SIMULATION run ${LINK} cancelled`);
  assert.equal(sim.body.pretend, false);
  const real = await read(await handle(post("cancel", { token: TOKEN }, asAlex), pretendFakes({ simulation: false, pretend: { scenario: "x" } })));
  assert.equal(real.body.line, `run ${LINK} cancelled`);
  assert.equal(real.body.pretend, false);
});

const reviewPreview = (status = "open", over = {}) => ({
  link_id: LINK, request: { simulation: false },
  review: { id: "rev-1", status, findings: { for_you: [{ id: "y1" }, { id: "y2" }] }, ...over },
});
const reviewFakes = (preview) => fakes({
  rpcAsUser: async (jwt, fn) => (fn === "switchboard_run_preview" ? { data: preview, error: null } : { data: null, error: { message: "x" } }),
});

test("review: I reviewed needs every finding acknowledged and the desktop ready; the service write gets only the validated answer", async () => {
  let f = reviewFakes(reviewPreview());
  let r = await read(await handle(post("review", { token: TOKEN, answer: "reviewed", acks: { y1: {} }, desktop: READY }, asAlex), f.deps));
  assert.equal(r.status, 409);
  assert.match(r.body.error, /acknowledge every/);
  f = reviewFakes(reviewPreview());
  r = await read(await handle(post("review", { token: TOKEN, answer: "reviewed", acks: { y1: {}, y2: {} } }, asAlex), f.deps));
  assert.equal(r.status, 409);
  assert.match(r.body.error, /desktop is not ready/);
  f = reviewFakes(reviewPreview());
  r = await read(await handle(post("review", { token: TOKEN, answer: "reviewed", desktop: READY,
    acks: { y1: { note: "ok", extra: 1 }, y2: { note: "z".repeat(300) } } }, asAlex), f.deps));
  assert.equal(r.status, 200);
  assert.equal(r.body.line, `review ${LINK} reviewed`);
  const patch = f.calls.answers[0].patch;
  assert.equal(patch.status, "reviewed");
  assert.deepEqual(Object.keys(patch.acks), ["y1", "y2"]);
  assert.deepEqual(patch.acks.y1, { note: "ok" });
  assert.equal(patch.acks.y2.note.length, 200);
  assert.deepEqual(patch.answer, { kind: "reviewed", text: "", at: "2026-11-23T15:00:00.000Z" });
});

test("review: a question keeps it open and its line carries 200 characters; the full text (up to 1000) is kept", async () => {
  const f = reviewFakes(reviewPreview());
  const text = `Why ${"q".repeat(600)}`;
  const r = await read(await handle(post("review", { token: TOKEN, answer: "question", text }, asAlex), f.deps));
  assert.equal(f.calls.answers[0].patch.status, "open");
  assert.equal(f.calls.answers[0].patch.answer.text, text);
  assert.ok(r.body.line.startsWith(`review ${LINK} question: Why`));
  assert.equal(r.body.line.length, `review ${LINK} question: `.length + 200);
  assert.ok(r.body.line.endsWith("…"));
  const long = await read(await handle(post("review", { token: TOKEN, answer: "changes_required", text: "x".repeat(1001) }, asAlex), reviewFakes(reviewPreview()).deps));
  assert.equal(long.status, 400);
  const none = await read(await handle(post("review", { token: TOKEN, answer: "changes_required" }, asAlex), reviewFakes(reviewPreview()).deps));
  assert.equal(none.status, 400);
});

test("review: refused when superseded, already answered, not a review link, or acks name another finding", async () => {
  const sup = await read(await handle(post("review", { token: TOKEN, answer: "question", text: "q" }, asAlex), reviewFakes(reviewPreview("superseded")).deps));
  assert.equal(sup.status, 409);
  assert.equal(sup.body.error, "The code has changed since this review. A new review comes after the next rehearsal.");
  const done = await read(await handle(post("review", { token: TOKEN, answer: "question", text: "q" }, asAlex), reviewFakes(reviewPreview("reviewed")).deps));
  assert.equal(done.status, 409);
  const notReview = await read(await handle(post("review", { token: TOKEN, answer: "question", text: "q" }, asAlex), reviewFakes({ link_id: LINK, review: null }).deps));
  assert.equal(notReview.status, 400);
  const f = reviewFakes(reviewPreview());
  const bad = await read(await handle(post("review", { token: TOKEN, answer: "question", text: "q", acks: { y9: {} } }, asAlex), f.deps));
  assert.equal(bad.status, 400);
  assert.equal(f.calls.answers.length, 0);
});

test("review: a voided or no-longer-current link answers nothing; a lost race is refused", async () => {
  for (const link of [{ voided_at: "t", current: true }, { voided_at: null, current: false }]) {
    const f = reviewFakes({ ...reviewPreview(), link });
    const r = await read(await handle(post("review", { token: TOKEN, answer: "question", text: "q" }, asAlex), f.deps));
    assert.equal(r.status, 409);
    assert.equal(f.calls.answers.length, 0);
  }
  const lost = fakes({
    rpcAsUser: async () => ({ data: reviewPreview(), error: null }),
    answerReview: async () => false,
  });
  const r = await read(await handle(post("review", { token: TOKEN, answer: "question", text: "q" }, asAlex), lost.deps));
  assert.equal(r.status, 409);
  assert.match(r.body.error, /changed while you answered/);
});

test("s13 (item 4): Reviewed on a full-commit review with no diff yet is refused in words, nothing written", async () => {
  const body = { token: TOKEN, answer: "reviewed", desktop: READY, acks: { y1: {}, y2: {} } };
  const f = reviewFakes(reviewPreview("open", { commit_full: "a".repeat(40), diff: null }));
  const r = await read(await handle(post("review", body, asAlex), f.deps));
  assert.equal(r.status, 409);
  assert.equal(r.body.error, NO_DIFF_YET);
  assert.equal(r.body.code, "no_diff");
  assert.equal(f.calls.answers.length, 0);
  // A question still goes through while the diff is on its way; so does Reviewed once it has arrived, or with no full commit.
  const q = reviewFakes(reviewPreview("open", { commit_full: "a".repeat(40), diff: null }));
  assert.equal((await handle(post("review", { token: TOKEN, answer: "question", text: "q" }, asAlex), q.deps)).status, 200);
  const arrived = reviewFakes(reviewPreview("open", { commit_full: "a".repeat(40), diff: { files: [] } }));
  assert.equal((await handle(post("review", body, asAlex), arrived.deps)).status, 200);
  const old = reviewFakes(reviewPreview("open", { commit_full: null, diff: null }));
  assert.equal((await handle(post("review", body, asAlex), old.deps)).status, 200);
  // The backstop: the constraint refused the write (the diff raced the click); same words.
  const raced = fakes({
    rpcAsUser: async () => ({ data: reviewPreview(), error: null }),
    answerReview: async () => "no_diff",
  });
  const rr = await read(await handle(post("review", body, asAlex), raced.deps));
  assert.equal(rr.status, 409);
  assert.equal(rr.body.error, NO_DIFF_YET);
});

test("lineText and resultLine", () => {
  assert.equal(lineText("  a\n b  "), "a b");
  assert.equal(lineText("x".repeat(250)).length, 200);
  assert.equal(resultLine("run", LINK, " resent", true), `SIMULATION run ${LINK} resent`);
});
