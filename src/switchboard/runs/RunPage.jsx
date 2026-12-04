import { Fragment, useEffect, useRef, useState } from 'react';
import {
  BUTTON, NOT_READY_BOX, OrgBanners, OrgPill, PANEL, ReasonInput, ResultLine, RunShell, SECOND_BUTTON, isPretend, isSimulation, localTime,
  refusalNote, shortHash,
} from './look';
import {
  PHASE_HEADERS, RERUN_LABEL, STOPS_AT_FIRST_FAILURE, afterApproveLines, allowsView, approveLabel, bannerLines, checkWord, clientOrgLine,
  countDetail, countSentence, groupedSteps, knockOnLines, notStarted, pageExpired, phaseWord, rehearsalOrg,
  rerunRequest, selectedByText, runCancelledLine, runEnd, runLine, runRerunsLine, runResentLine, sampleRoleLabel, stillValid, targetOrg, UNDO_NO_SAMPLE, notOfferedReason,
  checkOutcomeView, outcomeView, undoLine, undoScopeLine, validUntil, whatChanges,
  DELETE_TEST_PAGE, deletePageOrgProblem, keptTestLine, cannotUndoLines, readsView,
  manifestView, ownManifestProblems, rerunManifestProblems, targetWord, moduleRefusal, MODULE_REFUSAL_LINES,
  REMOVE_CLASS_PAGE, classInputLine, classKeptLine, idFileLeftLine, predictedView, removePageOrgProblem, tempCodeLine,
  isLogic,
} from './runContract';
import { desktopLine, notReadyReason } from './desktopCheck';

const NO_ANSWER = { answer: 'no_answer', panel: false, helper: false };

// sb3_pages-h6v A2: the Switchboard 3 run page (docs/technical-spec-sb3_pages-h6v.md part 3), parts 1-16 in the agreed
// order, for the pre-check and rehearsal page and the data operation page. It reads through a source: the simulated
// one (simulation.js) until B4 adds the real one. Status is read when the page opens and when Alex clicks; nothing
// runs on a timer. A3 added the desktop states (desktopCheck.js); A5 adds the expired, not started and check states.

export { desktopLine };

/** Part 7: the problem box. */
function ProblemBox({ r, closed }) {
  const t = targetOrg(r);
  const sel = r.selected_by ?? {};
  const knockOn = knockOnLines(r);
  // s52: a retired page undoes nothing, so it has no "Undoes" row.
  const undoScope = closed ? null : undoScopeLine(r);
  // s40 (O35, O38): a logic run's class input and what happens to its class.
  const classInput = classInputLine(r);
  const tempCode = tempCodeLine(r);
  return (
    <dl data-testid="run-problem" className={`${PANEL} grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2`}>
      <dt className="font-medium">Problem</dt>
      <dd className="min-w-0 break-words"><span data-testid="run-problem-label" className="font-bold mr-2">{r.problem?.label}</span>{r.problem?.sentence}</dd>
      <dt className="font-medium">What changes</dt><dd data-testid="run-what-changes" className="min-w-0 break-words">{whatChanges(r)}</dd>
      <dt className="font-medium">Selected by</dt>
      <dd data-testid="run-selected-by" className="min-w-0 break-words">
        {/* s50 (spec 17.28.1 item 6): the target's filter is labelled by its org_type, never production on a sandbox. */}
        {sel.sandbox_text
          ? <>{targetWord(r) === 'production' ? 'Production' : 'Target sandbox'}: {sel.text}<span className="block">Sandbox: {sel.sandbox_text}</span></>
          : selectedByText(r)}
        {sel.not_rehearsed && <span data-testid="run-not-rehearsed" className="block font-bold">Not rehearsed: {sel.not_rehearsed}</span>}
      </dd>
      <dt className="font-medium">Org</dt>
      <dd data-testid="run-org" className="min-w-0 font-mono break-all">
        {t?.alias}{rehearsalOrg(r) && <span className="block">{rehearsalOrg(r).alias} (sandbox rehearsal)</span>}
      </dd>
      <dt className="font-medium">Count</dt>
      <dd data-testid="run-count" className="min-w-0 break-words">{countDetail(r)}</dd>
      {classInput && (
        <>
          <dt className="font-medium">Class input</dt>
          <dd data-testid="run-class-input" className="min-w-0 break-words">{classInput}</dd>
        </>
      )}
      {tempCode && (
        <>
          <dt className="font-medium">Temporary class</dt>
          <dd data-testid="run-temp-code" className="min-w-0 break-words">{tempCode}</dd>
        </>
      )}
      {knockOn.length > 0 && (
        <>
          <dt className="font-medium">Knock-on</dt>
          <dd data-testid="run-knock-on" className="min-w-0 break-words">{knockOn.map((k) => <span key={k} className="block">{k}</span>)}</dd>
        </>
      )}
      {undoScope && (
        <>
          <dt className="font-medium">Undoes</dt>
          <dd data-testid="run-undo-scope" className="min-w-0 break-words">
            {undoScope}
          </dd>
        </>
      )}
      {r.page === 'check' && r.interrupted && (
        <>
          <dt className="font-medium">Interrupted</dt>
          <dd data-testid="run-interrupted" className="min-w-0 break-words">
            Run {r.interrupted.run_tag}{r.interrupted.at ? `, ${localTime(r.interrupted.at)}` : ''}{r.interrupted.where ? `: ${r.interrupted.where}` : ''}
          </dd>
        </>
      )}
      <dt className="font-medium">Side effects</dt><dd data-testid="run-side-effects" className="min-w-0 break-words">{r.side_effects}</dd>
      {Array.isArray(r.diagnosis_allows) && r.diagnosis_allows.length > 0 && (
        <>
          <dt className="font-medium">Diagnosis allows</dt>
          <dd data-testid="run-allows" className="min-w-0 break-words">{r.diagnosis_allows.map((a) => <span key={a} className="block">{a}</span>)}</dd>
        </>
      )}
      <AllowsRows allows={r.allows} />
    </dl>
  );
}

const rowsWord = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'row' : 'rows'}`;

/**
 * s28 (O2): the structured allows, beside the sentences: the mode, each kind with its limit, integrations and the
 * failure tolerance, each with its reason. Absent or malformed draws nothing (requestProblems refuses it at queue time).
 */
function AllowsRows({ allows }) {
  const a = allowsView(allows);
  if (!a) return null;
  return (
    <>
      <dt className="font-medium">Allowed</dt>
      <dd data-testid="run-allows-structured" data-mode={a.mode} className="min-w-0 break-words">
        <span data-testid="run-allows-mode" className="block">Mode: {a.mode === 'frozen' ? 'frozen' : 'moving'}</span>
        {a.kinds.map((k, i) => (
          // eslint-disable-next-line react/no-array-index-key -- kinds can repeat; the order is fixed
          <span key={i} data-testid="run-allows-kind" className="block">{k.kind}: up to {k.limit.toLocaleString('en-US')}. {k.reason}</span>
        ))}
        <span data-testid="run-allows-integrations" className="block">
          Integrations: {a.integrations.allowed ? 'allowed' : 'not allowed'}. {a.integrations.reason}
        </span>
        <span data-testid="run-allows-tolerance" className="block">
          Failures tolerated: up to {rowsWord(a.failure_tolerance.rows)}. {a.failure_tolerance.reason}
        </span>
      </dd>
    </>
  );
}

/** Part 8: the status line. */
function StatusLine({ r, run, closed, outcome }) {
  const until = validUntil(r.evidence);
  // s34 (O18): what the pre-check's runs kept in the sandbox, every set summed.
  const kept = keptTestLine(r, run);
  // s40 (O36): a stopped or failed logic run that kept its temporary class.
  const classKept = run ? classKeptLine(r, outcome) : null;
  // s40b: a file left behind never reads clean; both lines show when both apply.
  const fileLeft = run ? idFileLeftLine(r, outcome) : null;
  const reads = readsView(r, run);
  // A used link (A7): the phase being run reads running or how it ended (runEnd), from the stored run, not "waiting".
  // s21b: a failed run reads failed, never finished.
  const end = runEnd(run);
  const live = end
    ? { word: end.word, at: run.finished_at }
    : run?.picked_up_at ? { word: 'running', at: run.picked_up_at, lead: 'picked up ' } : null;
  return (
    <div data-testid="run-status" className="mb-4 text-sm text-dark break-words">
      {(r.phases ?? []).map((p) => {
        // s51: on a retired kind's page "Undo: not offered" replaces the Undo phase, never sits below it (s8b).
        if (closed && p.name === 'Undo') {
          return <p key={p.name} data-testid="run-undo-not-offered" className="m-0 font-medium">Undo: not offered.</p>;
        }
        // s40b: a PASS that left the Id file behind never reads clean.
        const shown = live && p.state === 'waiting' ? (fileLeft && live.word === 'finished: PASS' ? { ...live, word: 'finished: PASS, Id file left' } : live) : null;
        return (
          <p key={p.name} data-testid="run-phase" data-state={p.state} data-live={shown ? shown.word : undefined} className="m-0">
            {p.name}: <span className="font-medium">{shown ? shown.word : phaseWord(p.state)}</span>{p.rerun ? ' (run again)' : ''}
            {shown ? `, ${shown.lead ?? ''}${localTime(shown.at)}` : p.at ? `, ${localTime(p.at)}` : ''}
          </p>
        );
      })}
      {/* An undo has no 24-hour expiry, only its own deadline (Alex, s6); a check reads only, so nothing expires. */}
      {/* s34 (O18): what the pre-check's runs kept, right after how the run ended. */}
      {kept && <p data-testid="run-kept-test" className="m-0">{kept}</p>}
      {classKept && <p data-testid="run-class-kept" className="m-0 font-bold">{classKept}</p>}
      {fileLeft && <p data-testid="run-id-file-left" className="m-0 font-bold">{fileLeft}</p>}
      {/* s38 (O25): what a delete's pre-check read, in plain words. s51 (s48d): undo_until is for a restore by hand. */}
      {reads && (
        <div data-testid="run-reads" className="mt-1">
          <p className="m-0 font-medium">The pre-check read:</p>
          {reads.knock_on.map((k) => <p key={k} data-testid="run-reads-knock-on" className="m-0">{k}</p>)}
          {reads.undo_until && <p data-testid="run-reads-undo-until" className="m-0">The recycle bin keeps them until {localTime(reads.undo_until)}, for a restore by hand.</p>}
        </div>
      )}
      {/* s34: nor does a delete page, which has no checks of its own. */}
      {r.page !== 'undo' && r.page !== 'check' && r.page !== DELETE_TEST_PAGE && r.page !== REMOVE_CLASS_PAGE && (
        <p data-testid="run-valid-until" className="m-0">
          {until ? `Checks valid until ${localTime(until)}.` : 'No checks have passed yet, so nothing expires.'}
        </p>
      )}
      <p data-testid="run-version" className="m-0">
        Request version {r.version ?? 1}{r.corrected_at ? `, corrected ${localTime(r.corrected_at)}` : ''}.
      </p>
      {r.kept?.sandbox_test_data && <p data-testid="run-kept-sandbox" className="m-0">Kept in the sandbox: {r.kept.sandbox_test_data}</p>}
      {r.kept?.temp_code_in_production && <p data-testid="run-kept-code" className="m-0">Temporary code in production: {r.kept.temp_code_in_production}</p>}
    </div>
  );
}

/** Part 9: "Changed since you last approved", only after a correction. */
function ChangedBlock({ changed }) {
  if (!changed) return null;
  return (
    <section data-testid="run-changed" className={PANEL}>
      <h2 className="text-lg font-bold mb-2">Changed since you last approved</h2>
      <table className="w-full border-collapse mb-2">
        <thead><tr className="text-left border-b border-border"><th className="pr-3 py-1 font-medium">What</th><th className="pr-3 py-1 font-medium">Was</th><th className="py-1 font-medium">Now</th></tr></thead>
        <tbody>
          {(changed.items ?? []).map((it) => (
            <tr key={it.what} className="border-b border-border align-top"><td className="pr-3 py-1">{it.what}</td><td className="pr-3 py-1 break-words">{it.old}</td><td className="py-1 font-bold break-words">{it.new}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="m-0 break-words">Why: {changed.reason}</p>
    </section>
  );
}

/** Part 10: the sample record, now and after. Not on the pre-check, which reads it. */
const records = (v) => `${v.toLocaleString('en-US')} ${v === 1 ? 'record' : 'records'}`;

/**
 * s17: a data operation's or undo's outcome, below the status: only the parts outcomeView names, and only once this
 * link is used (the database returns it only on the link whose run recorded it).
 */
function Outcome({ r, outcome, used }) {
  // s32 (item e): a check page's result, {check: {job, at_goal, at_backup, neither}}: the job state and three counts.
  const check = used && r.page === 'check' ? checkOutcomeView(outcome) : null;
  if (check) {
    return (
      <section data-testid="run-outcome" className={PANEL}>
        <h2 className="text-lg font-bold mb-2">What the check found</h2>
        <p data-testid="run-outcome-job" className="m-0 mb-2 font-medium">Job: {check.job === 'none' ? 'no job (a small run)' : check.job}</p>
        <ul data-testid="run-outcome-check" className="list-disc pl-6 m-0">
          <li>At the goal: {records(check.at_goal)}</li>
          <li>Back as the backup had them: {records(check.at_backup)}</li>
          <li>Neither: {records(check.neither)}</li>
        </ul>
      </section>
    );
  }
  const view = used && ['dataop', 'undo', DELETE_TEST_PAGE, REMOVE_CLASS_PAGE].includes(r.page) ? outcomeView(outcome) : null;
  if (!view) return null;
  const shown = (v) => (v === null ? '' : typeof v === 'number' ? v.toLocaleString('en-US') : v);
  return (
    <section data-testid="run-outcome" className={PANEL}>
      <h2 className="text-lg font-bold mb-2">What the run did</h2>
      {view.changed !== null && <p data-testid="run-outcome-changed" className="m-0 mb-2 font-medium">Changed: {records(view.changed)}</p>}
      {/* s40 (O36): a logic run's batch job and how its class got its records. */}
      {view.job && (
        <p data-testid="run-outcome-job" className="m-0 mb-2">
          Batch job: {view.job.batches_done.toLocaleString('en-US')} of {view.job.batches.toLocaleString('en-US')} {view.job.batches === 1 ? 'batch' : 'batches'} done, {view.job.errors.toLocaleString('en-US')} {view.job.errors === 1 ? 'error' : 'errors'}.
        </p>
      )}
      {/* s40b: what a removal removed, and the Id file, each on its own line. */}
      {view.remove && (
        <ul data-testid="run-outcome-remove" className="list-disc pl-6 m-0 mb-2 break-words">
          <li>Removed: {view.remove.removed.length ? view.remove.removed.join(', ') : 'nothing'}</li>
          {/* s43b (263): what find_kept_class found already gone, beside what this run removed. */}
          {view.remove.already_gone.length > 0 && <li data-testid="run-outcome-already-gone">Already gone: {view.remove.already_gone.join(', ')}</li>}
          <li>Tests run in the validation: {view.remove.test_count.toLocaleString('en-US')}</li>
          <li>Id file: {view.remove.id_file}</li>
        </ul>
      )}
      {!view.remove && view.id_file && <p data-testid="run-outcome-id-file" className="m-0 mb-2">Id file: {view.id_file}</p>}
      {view.input && (
        <p data-testid="run-outcome-input" className="m-0 mb-2">
          {view.input === 'ids' ? "The class was given the pre-check's Ids." : 'The class found its own records.'}
        </p>
      )}
      {view.rows.length > 0 && (
        <div className="mb-2 overflow-x-auto">
          <table className="w-full border-collapse">
            <thead><tr className="text-left border-b border-border"><th className="pr-3 py-1 font-medium">Check</th><th className="pr-3 py-1 font-medium">Before</th><th className="pr-3 py-1 font-medium">Goal</th><th className="py-1 font-medium">After</th></tr></thead>
            <tbody>
              {view.rows.map((row, i) => (
                // eslint-disable-next-line react/no-array-index-key -- labels can repeat; the order is fixed
                <tr key={i} data-testid="run-outcome-row" data-knock-on={row.knock_on ? 'true' : 'false'} className="border-b border-border">
                  <td className="pr-3 py-1 break-words">{row.knock_on ? `Knock-on: ${row.label}` : row.label}</td>
                  <td className="pr-3 py-1">{shown(row.before)}</td><td className="pr-3 py-1">{shown(row.goal)}</td><td className="py-1">{shown(row.after)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {view.skipped.length > 0 && (
        <ul data-testid="run-outcome-skipped" className="list-disc pl-6 m-0 mb-2">
          {view.skipped.map((k, i) => (
            // eslint-disable-next-line react/no-array-index-key -- kinds can repeat; the order is fixed
            <li key={i}>Skipped, {k.kind}: {records(k.count)}</li>
          ))}
        </ul>
      )}
      {view.stopped && (
        <div data-testid="run-outcome-stopped">
          {view.stopped.already_changed !== null && <p className="m-0 mb-1 font-medium">Stopped. Already changed: {records(view.stopped.already_changed)}</p>}
          {view.stopped.by_step && <p data-testid="run-outcome-by-step" className="m-0 mb-1">Stopped at {view.stopped.by_step.step} on {view.stopped.by_step.object}</p>}
          {view.stopped.next && <p data-testid="run-outcome-next" className="m-0 mb-1">Next: {view.stopped.next}</p>}
          {view.stopped.saved_on_pc.length > 0 && (
            <>
              <p className="m-0">Saved on the PC:</p>
              <ul className="list-disc pl-6 m-0 break-all">{view.stopped.saved_on_pc.map((s, i) => (
                // eslint-disable-next-line react/no-array-index-key -- a path can repeat; the order is fixed
                <li key={i} className="font-mono">{s}</li>
              ))}</ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function SampleRecord({ r, sample, closed }) {
  // s28 (item c): an open undo with no sample says why; a closed one counts nothing, so it says nothing.
  if (r.page === 'undo' && !sample?.records?.length) {
    return closed ? null : <p data-testid="run-sample-none" className="mb-4 text-sm text-dark break-words">{UNDO_NO_SAMPLE}</p>;
  }
  if (['precheck', 'correction', 'check', DELETE_TEST_PAGE].includes(r.page) || !sample?.records?.length) return null;
  return (
    <section data-testid="run-sample" className={PANEL}>
      <h2 className="text-lg font-bold mb-2">Sample record</h2>
      {sample.records.map((rec) => (
        <div key={rec.id_label} data-testid="run-sample-record" data-role={rec.role} className="mb-2 overflow-x-auto">
          <p className="font-medium m-0 mb-1">
            {sampleRoleLabel(rec.role) && <span data-testid="run-sample-role" className="font-bold mr-2">{sampleRoleLabel(rec.role)}:</span>}
            {rec.id_label}
          </p>
          {typeof rec.child_count === 'number' && <p data-testid="run-sample-children" className="m-0 mb-1">{rec.child_count} child {rec.child_count === 1 ? 'record' : 'records'} deleted with it.</p>}
          <table className="w-full border-collapse">
            <thead><tr className="text-left border-b border-border"><th className="pr-3 py-1 font-medium">Field</th><th className="pr-3 py-1 font-medium">Now</th><th className="py-1 font-medium">After</th></tr></thead>
            <tbody>
              {(rec.fields ?? []).map((f) => (
                <tr key={f.name} className={`border-b border-border ${f.now !== f.after ? 'font-bold' : ''}`}>
                  <td className="pr-3 py-1 font-mono break-all">{f.name}</td><td className="pr-3 py-1 break-words">{f.now}</td><td className="py-1 break-words">{f.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}

/** Screen d: "Still valid, not run again", each check with its time. */
function StillValid({ r }) {
  const list = stillValid(r);
  if (!list.length) return null;
  return (
    <section data-testid="run-still-valid" className="mb-4 text-sm text-dark min-w-0">
      <h2 className="text-lg font-bold mb-2">Still valid, not run again</h2>
      <ul className="list-disc pl-6 space-y-1 m-0">
        {list.map((c) => <li key={c.check} data-testid="run-still-valid-check" className="break-words">{checkWord(c.check)}, passed {localTime(c.passed_at)}</li>)}
      </ul>
    </section>
  );
}

/** Part 12: "This run will:", grouped, a pill on every step. */
function RunWill({ r, title = 'This run will:', testId = 'run-will', showPredicted = true }) {
  // The rerun's list repeats the pre-check, so it doesn't draw the prediction a second time.
  const predicted = showPredicted ? predictedView(r) : null;
  return (
    <section data-testid={testId} className="mb-4 text-sm text-dark min-w-0">
      <h2 className="text-lg font-bold mb-2">{title}</h2>
      {groupedSteps(r).map(({ group, steps }) => (
        <div key={group} data-testid="run-group" className="mb-3">
          <h3 className="font-bold mb-1">{group}</h3>
          <ol className="list-decimal pl-6 space-y-1 m-0">
            {steps.map((s, i) => (
              <li key={`${s.code}-${i}`} data-testid="run-step" data-code={s.code} className="break-words">
                {/* s50: the module's words; with no manifest (a pretend request may have none) only the code. */}
                <OrgPill org={s.org} /> {s.text ?? <span className="font-mono">{s.code}</span>}
                {/* s40b (O34): the prediction beside the step that compares with it. */}
                {predicted?.at === s.code && <Predicted p={predicted} />}
              </li>
            ))}
          </ol>
        </div>
      ))}
      <p data-testid="run-stops" className="m-0 font-medium">{STOPS_AT_FIRST_FAILURE}</p>
    </section>
  );
}

/**
 * s50 (spec 17.28.1 item 3, 17.28.4): "What this run reads and writes", from the module's manifest, above the steps and
 * before Approve. Without a valid manifest: why, never an empty section (a pretend request with none shows neither).
 */
/** A tool refusal's sentence as the page says it: the fix is the thread's, and no link is at stake here. */
const pageWords = (p) => p.replace(/; run `sb manifest .*? request\.\w+\. No link was issued\.$/, '.')
  .replace(/: run `sb manifest .*? request\.\w+; /, ': ').replace(/ No link was issued\.$/, '');
function ReadsWrites({ r, problems, offered }) {
  if (problems.length) {
    return (
      <section data-testid="run-no-manifest" role="alert" className={`${PANEL} break-words`}>
        <p className="font-bold m-0 mb-1">This request has no reads-and-writes section from the module.</p>
        <ul className="list-disc pl-6 m-0">{problems.map((p) => <li key={p}>{pageWords(p)}</li>)}</ul>
        {offered && <p data-testid="run-no-manifest-offer" className="m-0 mt-1">Nothing can be approved here until the thread corrects the request.</p>}
      </section>
    );
  }
  const lines = manifestView(r);
  if (!lines) return null;
  return (
    <section data-testid="run-reads-writes" className="mb-4 text-sm text-dark min-w-0">
      <h2 className="text-lg font-bold mb-2">What this run reads and writes</h2>
      <ul className="list-disc pl-6 space-y-1 m-0 break-words">{lines.map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}</ul>
    </section>
  );
}

/** s40 (O34): a logic run's prediction, at the rehearsal and at the read-back. */
function Predicted({ p }) {
  return (
    <section data-testid="run-predicted" className="mt-2 mb-1 p-3 rounded border border-border bg-white">
      <h4 className="font-bold m-0 mb-2">Predicted</h4>
      {p.records.map((rec, i) => (
        // eslint-disable-next-line react/no-array-index-key -- labels can repeat; the order is fixed
        <div key={i} data-testid="run-predicted-record" className="mb-2 overflow-x-auto">
          <p className="font-medium m-0 mb-1">{rec.label}</p>
          <table className="w-full border-collapse">
            <thead><tr className="text-left border-b border-border"><th className="pr-3 py-1 font-medium">Field</th><th className="pr-3 py-1 font-medium">Before</th><th className="py-1 font-medium">After</th></tr></thead>
            <tbody>
              {rec.fields.map((f) => (
                <tr key={f.name} className={`border-b border-border ${f.before !== f.after ? 'font-bold' : ''}`}>
                  <td className="pr-3 py-1 font-mono break-all">{f.name}</td><td className="pr-3 py-1 break-words">{f.before}</td><td className="py-1 break-words">{f.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <p data-testid="run-predicted-counts" className="m-0">{p.counts}</p>
    </section>
  );
}

/** Part 15: details, closed by default. */
function Details({ details, runTag }) {
  const d = details ?? {};
  return (
    <details data-testid="run-details" className={PANEL}>
      <summary className="cursor-pointer font-medium">Details</summary>
      <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
        <dt className="font-medium">Run tag</dt><dd className="font-mono break-all">{runTag}</dd>
        <dt className="font-medium">Run folder</dt><dd className="font-mono text-xs break-all">{d.run_folder}</dd>
        {(d.hashes ?? []).map((x) => (
          <Fragment key={x.name}>
            <dt className="font-mono text-xs">{x.name}</dt>
            <dd className="min-w-0"><span className="font-mono font-bold">{shortHash(x.sha256)}</span><span className="block font-mono text-xs break-all">{x.sha256}</span></dd>
          </Fragment>
        ))}
      </dl>
      {(d.queries ?? []).map((q) => (
        <div key={q.label} className="mt-2">
          <p className="font-medium m-0 mb-1">{q.label}</p>
          <pre data-testid="run-query" className="m-0 p-3 bg-white rounded border border-border font-mono text-xs whitespace-pre-wrap break-words">{q.soql}</pre>
        </div>
      ))}
      {Array.isArray(d.added_ids) && d.added_ids.length > 0 && (
        <p className="mt-2 break-words">Added Ids: <span className="font-mono">{d.added_ids.join(', ')}</span></p>
      )}
    </details>
  );
}

/** B4: the function's own line when its reply has one (a simulation's carries "SIMULATION "), else the page's. */
const lineOf = (reply, fallback) => (typeof reply?.line === 'string' && reply.line ? reply.line : fallback);

export default function RunPage({ source }) {
  const sim = isSimulation(source);
  // s28: a pretend page is a simulation whose run goes to the helper: it carries the extension's marks, as a real page
  // does, with SIMULATION lines and data-switchboard-pretend. A plain simulation carries none.
  const pretend = isPretend(source);
  const marked = !sim || pretend;
  const [loaded, setLoaded] = useState(null);
  const [error, setError] = useState(null);
  const [note, setNote] = useState(null);
  const [desktop, setDesktop] = useState(null);
  const [rechecked, setRechecked] = useState(false);
  const [expiredAtClick, setExpiredAtClick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [reason, setReason] = useState('');
  const [sent, setSent] = useState(null);
  const [cancelled, setCancelled] = useState(null);
  // s20, the extension's marks (spec 14.7): running only while the Approve or resend request is out; the action id
  // once either has returned the run's action id (not a correction's reruns).
  const [running, setRunning] = useState(false);
  const [actionId, setActionId] = useState(null);

  // Read once when the page opens: the request, then the desktop. Never again by itself.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const page = await source.load();
        if (!live) return;
        setLoaded(page);
        // A check that throws counts as no answer, so the page still offers "Check again".
        const d = await source.checkDesktop().catch(() => NO_ANSWER);
        if (live) setDesktop(d);
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => { live = false; };
  }, [source]);

  const r = loaded?.request;
  const ready = desktop?.answer === 'running';
  // The undo page has no 24-hour expiry, only its own deadline (pageExpired).
  const expired = expiredAtClick || (r ? pageExpired(r) : false);
  // An undo page after its deadline: the reason, and no buttons at all. Read at render (page open or a click).
  // s51 (6.pg2c): an undelete or a delete's undo, which the module no longer runs: the reason, and no buttons at all.
  const closed = r ? notOfferedReason(r) : null;
  // The stored run, read at page load: approved and never picked up, or approved and still waiting for pickup.
  const stored = loaded?.run ?? null;
  // A rerun asked for after a run that never started supersedes it (Alex, s6b): the page then follows the rerun.
  const superseded = notStarted(stored) && Date.parse(r?.rerun_at ?? '') > Date.parse(stored?.consumed_at ?? '');
  const run = superseded ? null : stored;
  const unpicked = notStarted(run);
  // s21b: a finished run is never waiting, even one closed before its pickup was recorded.
  const waiting = Boolean(run?.consumed_at) && !unpicked && !run?.picked_up_at && !run?.finished_at;
  // Picked up or finished: the link is used, so the page only reports. s21b: a run the expiry closed (finished, never
  // picked up) never started, so it shows "Not started", not this.
  const used = Boolean(run?.consumed_at) && !unpicked && Boolean(run?.picked_up_at || run?.finished_at);
  const end = used ? runEnd(run) : null;
  // A rerun asked for and not yet passed: the evidence is still old, but a second rerun is refused (part 5).
  // B4: the real source marks a rerun (a correction's Approve too) approved and not yet finished as rerun_pending.
  const rerunWaiting = (Boolean(r?.rerun_at) && expired && !run?.consumed_at) || r?.rerun_pending === true;
  // The one action this page offers: Approve; once the checks expired, the rerun (its own approval); after a run
  // that never started, the resend.
  // s50b (s48g item 4): once the data operation has written (its outcome, or the module saying so), no rerun.
  // s51: a finished rerun (the real source's rerun_run) may carry the same refusal.
  const rerunRun = loaded?.rerun_run ?? null;
  const rerunEnded = rerunRun ? runEnd({ ...rerunRun, finished_at: rerunRun.finished_at ?? null }) : null;
  const written = Boolean(loaded?.outcome) || [stored?.summary, rerunRun?.summary].some((s) => moduleRefusal(s) === 'written');
  // sb3_runpages-w4p (D10): a logic data operation (or its correction) is never offered the rerun: a new pre-check,
  // with its tests and code review, is queued from the chat instead.
  const logic = isLogic(r) && (r?.page === 'dataop' || (r?.page === 'correction' && r?.base_page === 'dataop'));
  const offered = closed || waiting || used || rerunWaiting || (expired && (written || logic)) ? null : expired ? 'rerun' : unpicked ? 'resend' : 'approve';
  // s16: the real source marks a write whose shown count isn't the database's; that page offers no Approve.
  const countRefused = offered === 'approve' && typeof r?.count_mismatch === 'string' ? r.count_mismatch : null;
  // s50 (spec 17.28.4): without the module's manifest the page offers no Approve, no Try again and no rerun; without
  // a valid rerun_manifest, no rerun (spec 17.28.3).
  const manifestOff = r ? ownManifestProblems(r) : [];
  const rerunOff = offered === 'rerun' && r ? rerunManifestProblems(r) : [];
  const mode = countRefused || manifestOff.length || rerunOff.length ? null : offered;
  const quiet = waiting || used || rerunWaiting;
  // One value decides both the action button and the red bar.
  const canApprove = Boolean(r) && Boolean(mode) && ready && !sent && !cancelled;
  // The "Desktop not ready" section with Check again: the desktop answered "not ready" and the page offers an action.
  const notReady = Boolean(r) && Boolean(mode) && Boolean(desktop) && !ready && !sent && !cancelled;

  // Focus after a click: to Check again when the section appears, to Approve when a check succeeds.
  const approveRef = useRef(null);
  const checkAgainRef = useRef(null);
  const [focusTo, setFocusTo] = useState(null);
  useEffect(() => {
    const el = focusTo === 'approve' ? approveRef.current : focusTo === 'check' ? checkAgainRef.current : null;
    if (el && !el.disabled) { el.focus(); setFocusTo(null); }
  }, [focusTo, canApprove, notReady, busy]);

  // One click at a time: the ref blocks a second click before the disabled buttons have re-rendered.
  const inFlight = useRef(false);
  const once = (fn) => async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNote(null);
    try { await fn(); } finally { inFlight.current = false; setBusy(false); }
  };
  // One ask of the desktop; a check that throws counts as no answer.
  const ask = () => source.checkDesktop().catch(() => NO_ANSWER);

  const approve = once(async () => {
    try {
      // At the click: the checks against now, then (Q9) the desktop once more. Either failing approves nothing.
      // A request of a retired kind has no buttons; the click approves nothing.
      if (notOfferedReason(r)) return;
      // Checks that expire while the page is open: the click approves nothing, and the page offers the rerun (on a
      // logic run, the notice instead: D10).
      if (mode !== 'rerun' && pageExpired(r)) {
        setExpiredAtClick(true);
        return;
      }
      const d = await ask();
      setDesktop(d);
      setRechecked(true);
      if (d?.answer !== 'running') { setFocusTo('check'); return; }
      if (mode === 'rerun') { setSent(await source.rerun()); return; }
      setRunning(true);
      let out;
      try { out = mode === 'resend' ? await source.resend() : await source.approve(); } finally { setRunning(false); }
      // A correction's Approve (as_rerun) returns the reruns' action, the pre-check, not the run: no action-id mark.
      if (typeof out?.action_id === 'string' && out.action_id && !out.as_rerun) setActionId(out.action_id);
      setSent(out);
    } catch (e) {
      setNote(refusalNote(e, 'Nothing was approved.'));
    }
  });

  // "Check again": one more ask, only on the click.
  const checkAgain = once(async () => {
    setChecking(true);
    try {
      const d = await ask();
      setDesktop(d);
      setRechecked(true);
      setFocusTo(d?.answer === 'running' ? 'approve' : 'check');
    } finally {
      setChecking(false);
    }
  });

  const dontRun = once(async () => {
    try {
      setCancelled(await source.cancel(reason));
    } catch (e) {
      setNote(refusalNote(e, 'Nothing ran; try again.'));
    }
  });

  if (error) return <RunShell source={source}><p data-testid="run-error" className="text-dark break-words">{error}</p></RunShell>;
  if (!r) return <RunShell source={source}><p className="text-muted">Loading…</p></RunShell>;
  // s34 (O24): a delete page with any org but its one sandbox is never drawn, so it can't be approved.
  // s40: so is a removal page with any org but its one production org.
  const orgProblem = deletePageOrgProblem(r) ?? removePageOrgProblem(r);
  if (orgProblem) return <RunShell source={source}><p data-testid="run-error" className="text-dark break-words">{orgProblem}</p></RunShell>;

  // A closed undo changes nothing: its banner says so, and the count sentence, "After you approve" and the desktop go.
  // In rerun mode the action is the pre-check and rehearsal: its banners, not the write's.
  // s50: a closed undo's banner is its target's, by org_type.
  const banners = closed ? { production: null, sandbox: null, [targetWord(r)]: 'Nothing changes: this kind of run is no longer offered.' } : bannerLines(mode === 'rerun' ? rerunRequest(r) : r);
  const sentence = closed ? null : countSentence(r);
  // A closed undo says "Undo: not offered" in its status line; a second "Undo:" line would only repeat it.
  const undo = closed ? null : undoLine(r);
  const linkId = loaded.link_id;

  return (
    <RunShell source={source} approvable={canApprove}>
      <OrgBanners production={banners.production} sandbox={banners.sandbox} />
      {/* data-settled: the request and the desktop's first answer are both in, so the page is drawn whole. */}
      {/* s52: a retired kind's stored headline (e.g. "RESTORES … FROM THE RECYCLE BIN") would promise a run that never comes. */}
      <p data-testid="run-headline" data-settled={desktop ? 'true' : 'false'} className="font-bold text-dark mb-2 break-words">{closed ? 'NO LONGER OFFERED' : r.headline}</p>
      <p className="text-sm text-dark">Project</p>
      <p
        className="font-mono text-dark mb-4 break-all" data-switchboard-project={r.project_code} data-switchboard-kind={marked ? 'run' : 'simulation'}
        data-switchboard-pretend={pretend ? '' : undefined}
        data-switchboard-running={marked && running ? '' : undefined} data-switchboard-action-id={marked && actionId ? actionId : undefined}
      >{r.project_code}</p>
      <h2 data-testid="run-phase-header" className="text-xl font-bold text-dark mb-1">{PHASE_HEADERS[r.page]}</h2>
      <p data-testid="run-client-org" className="text-dark mb-4 break-words">{clientOrgLine(r)}</p>
      {sentence && <p data-testid="run-count-sentence" className="text-2xl font-bold text-dark mb-3 break-words">{sentence}</p>}
      <ProblemBox r={r} closed={closed} />
      <StatusLine r={r} run={used ? run : null} closed={closed} outcome={loaded.outcome} />
      <Outcome r={r} outcome={loaded.outcome} used={used} />
      <ChangedBlock changed={r.changed} />
      <SampleRecord r={r} sample={loaded.sample} closed={closed} />
      {undo && <p data-testid="run-undo" className="mb-4 text-dark font-medium break-words">{undo}</p>}
      {/* s38 (O26): what the undo can't put back, its own block before Approve. */}
      {!closed && cannotUndoLines(r).length > 0 && (
        <div data-testid="run-cannot-undo" className="mb-4 text-dark break-words">
          {/* s52: a delete has no undo run (s48d); its restore is by hand. */}
          <p className="m-0 font-bold">{r.operation?.kind === 'delete' ? "A restore by hand can't put back:" : "The undo can't put back:"}</p>
          <ul className="list-disc pl-6 m-0">{cannotUndoLines(r).map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      )}
      {/* s50: what the run reads and writes, above the steps, before Approve. */}
      {!closed && <ReadsWrites r={r} problems={manifestOff} offered={Boolean(offered)} />}
      {/* A closed undo will run nothing, so "This run will:" is left out (A7). */}
      {!closed && <RunWill r={r} />}
      <StillValid r={r} />

      {!notReady && !closed && !quiet && (
        <p data-testid="run-desktop" data-answer={desktop?.answer ?? 'checking'} className="mb-4 text-sm text-dark break-words min-w-0">
          {/* Expired, sent or not run: no fix to offer, since nothing can be approved here. */}
          {desktopLine(desktop, rechecked, { fix: ready || !desktop })}
        </p>
      )}
      {countRefused && !sent && !cancelled && (
        <p data-testid="run-count-mismatch" role="alert" className="mb-4 text-dark break-words">{countRefused}</p>
      )}
      {expired && !closed && !quiet && !sent && !cancelled && !unpicked && (
        <p data-testid="run-expired" className="mb-4 text-dark break-words">
          {logic
            ? 'The checks have expired: they last 24 hours from the oldest one. This logic run can\'t be approved now.'
            : 'The checks have expired: they last 24 hours from the oldest one. The data operation can\'t be approved until the pre-check and rehearsal run again; once they pass, this page offers it.'}
        </p>
      )}
      {rerunOff.length > 0 && !manifestOff.length && !sent && !cancelled && (
        <section data-testid="run-no-rerun-manifest" role="alert" className={`${PANEL} break-words`}>
          <p className="font-bold m-0 mb-1">"{RERUN_LABEL}" isn't offered: the module's manifest of that run isn't on this request.</p>
          <ul className="list-disc pl-6 m-0">{rerunOff.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      )}
      {unpicked && !closed && (
        <div data-testid="run-not-started" className={PANEL}>
          <p className="font-bold m-0 mb-1">Not started. Nothing ran.</p>
          <p className="m-0 break-words">
            Approved {localTime(run.consumed_at)}, and the desktop helper didn't pick it up within 15 minutes.{' '}
            {expired && logic
              // D10: a logic run is never rerun from this page.
              ? <span data-testid="run-not-started-logic">The checks have since expired, so it can't be resent. A logic run's pre-check isn't run again from this page: queue a new pre-check, with its tests and code review, from the chat.</span>
              : expired
              // Alex (s6b): a run that never started leaves its link unused for the rerun, so this is no dead end.
              ? <span data-testid="run-not-started-rerun">The checks have since expired, so it can't be resent. This link counts as unused because the run never started: run the pre-check and rehearsal again below, and once they pass this page offers the data operation.</span>
              : 'Try again resends the same run, unchanged, with no new link from the chat.'}
          </p>
        </div>
      )}
      {waiting && (
        <div data-testid="run-waiting" className={PANEL}>
          <p className="font-medium m-0 mb-1">Approved {localTime(run.consumed_at)}</p>
          <p className="m-0 break-words">Waiting for the desktop helper to pick it up, within 15 minutes of approval.</p>
        </div>
      )}
      {used && (
        // s21b: how it ended, with a failed run's reason. No result line and no line mark: the helper posts those.
        <div data-testid="run-used" data-end={end?.state ?? 'running'} className={PANEL}>
          <p className="font-medium m-0 mb-1">
            {end ? `${end.state === 'failed' ? 'Failed' : 'Finished'} ${localTime(run.finished_at)}${end.state === 'pass' ? ': PASS' : end.state === 'fail' ? ': FAIL' : ''}` : `Picked up ${localTime(run.picked_up_at)}, running`}
          </p>
          {end?.reason && <p data-testid="run-end-reason" className="m-0 mb-1 break-words">Reason: {end.reason}</p>}
          {/* s50b: the module's refusal before step 1 says nothing ran (and, once written, that no rerun comes). */}
          {moduleRefusal(end?.reason) && <p data-testid="run-end-refused" data-refusal={moduleRefusal(end.reason)} className="m-0 mb-1 break-words font-medium">{MODULE_REFUSAL_LINES[moduleRefusal(end.reason)]}</p>}
          <p className="m-0 break-words">Approved {localTime(run.consumed_at)}. This link is used; the results come back to Alfred.</p>
        </div>
      )}
      {rerunWaiting && (
        <div data-testid="run-rerun-waiting" className={PANEL}>
          <p className="font-medium m-0 mb-1">Pre-check and rehearsal asked for again, {localTime(r.rerun_at)}</p>
          <p className="m-0 break-words">Once they pass, this page offers the data operation. A second rerun isn't offered while this one is waiting or running.</p>
        </div>
      )}
      {/* s51 (spec 17.30.5 B): how the last rerun ended, when it didn't pass: its reason, and the module's refusal. */}
      {rerunEnded && ['fail', 'failed'].includes(rerunEnded.state) && !rerunWaiting && (
        <div data-testid="run-rerun-end" data-end={rerunEnded.state} className={PANEL}>
          <p className="font-medium m-0 mb-1">The pre-check and rehearsal, run again: {rerunEnded.word}{rerunRun.finished_at ? `, ${localTime(rerunRun.finished_at)}` : ''}</p>
          {rerunEnded.reason && <p data-testid="run-rerun-end-reason" className="m-0 mb-1 break-words">Reason: {rerunEnded.reason}</p>}
          {moduleRefusal(rerunEnded.reason) && <p data-testid="run-rerun-end-refused" data-refusal={moduleRefusal(rerunEnded.reason)} className="m-0 break-words font-medium">{MODULE_REFUSAL_LINES[moduleRefusal(rerunEnded.reason)]}</p>}
        </div>
      )}

      {!closed && !quiet && (
        <section data-testid="run-after" className="mb-4 text-sm text-dark min-w-0">
          <h2 className="text-lg font-bold mb-2">After you approve</h2>
          {/* In rerun mode the action on offer is the pre-check, so these lines describe it. */}
          <ul className="list-disc pl-6 space-y-1 m-0 break-words">{afterApproveLines(mode === 'rerun' ? rerunRequest(r) : r).map((l) => <li key={l}>{l}</li>)}</ul>
        </section>
      )}

      <Details details={r.details} runTag={r.run_tag} />
      {note && <p data-testid="run-note" role="alert" className="mb-4 text-dark break-words">{note}</p>}

      {cancelled ? (
        <div data-testid="run-cancelled" className={PANEL}>
          <p className="font-medium m-0 mb-1">Not run</p>
          <p className="m-0 mb-3 break-words">{cancelled.reason || 'No reason given.'}</p>
          <ResultLine line={lineOf(cancelled, runCancelledLine(linkId, cancelled.reason, pretend))} sim={sim} pretend={pretend} linkId={linkId} />
        </div>
      ) : closed ? (
        // After the undo deadline: why, and no buttons.
        // s51: kept as run-undo-closed, the name the existing tests use, for a page not offered.
        <div data-testid="run-undo-closed" className={PANEL}>
          <p className="font-medium m-0 mb-1">Not offered</p>
          <p className="m-0 break-words">{closed}</p>
        </div>
      ) : quiet ? null : sent ? (
        <div data-testid="run-sent" data-mode={mode} className={PANEL}>
          <p className="font-medium m-0 mb-1">
            {pretend ? 'Pretend: ' : sim ? 'Simulated: ' : ''}{sent.rerun ? 'The pre-check and rehearsal were sent to the desktop helper' : sent.as_rerun ? 'The checks to run again were sent to the desktop helper' : sent.resent ? 'Resent to the desktop helper' : 'Sent to the desktop helper'}
          </p>
          <p data-testid="run-sent-text" className="m-0 mb-3 break-words">
            {/* s28: a pretend run really goes to the helper, which makes its data up. */}
            {pretend ? 'Sent as a pretend run: its data is made up and no org is touched. It must pick the run up within 15 minutes. '
              : sim ? 'Nothing was sent: this is a simulation, and no org was touched. ' : 'It must pick the run up within 15 minutes. '}
            {sent.rerun || sent.as_rerun ? 'Once they pass, this same page offers the data operation.' : ''}
          </p>
          {/* as_rerun on an Approve: the database recorded a correction's Approve as its reruns (251), not the write.
              The expired-checks rerun (mode rerun) also replies as_rerun, and keeps the bare line. */}
          <ResultLine
            line={lineOf(sent, sent.resent ? runResentLine(linkId, pretend) : mode === 'approve' && sent.as_rerun && !sent.rerun ? runRerunsLine(linkId, pretend) : runLine(linkId, pretend))}
            sim={sim} pretend={pretend} linkId={linkId} wake
          />
        </div>
      ) : (
        <>
          {notReady && (
            // Not ready, for any reason: this section stands in place of Approve, above Don't run.
            <section data-testid="run-desktop-not-ready" aria-labelledby="run-desktop-not-ready-heading" className={NOT_READY_BOX}>
              <h2 id="run-desktop-not-ready-heading" className="text-lg font-bold mb-1">Desktop not ready</h2>
              <p data-testid="run-desktop" role="status" data-answer={checking ? 'checking' : desktop.answer} className="m-0 mb-3 break-words">
                {checking ? 'Checking the desktop…' : notReadyReason(desktop, rechecked)}
              </p>
              <button ref={checkAgainRef} data-testid="run-check-again" className={BUTTON} disabled={busy} onClick={checkAgain}>Check again</button>
            </section>
          )}
          {/* D10: in place of the rerun button on an expired logic run. */}
          {/* After a run that never started, the "Not started" panel says it instead. */}
          {expired && logic && !closed && !cancelled && !unpicked && (
            <p data-testid="run-logic-no-rerun" role="status" className={`${PANEL} break-words`}>
              A logic run's pre-check isn't run again from this page: queue a new pre-check, with its tests and code review, from the chat.
            </p>
          )}
          <ReasonInput value={reason} onChange={setReason} disabled={busy} />
          <div className="flex flex-col sm:flex-row gap-3">
            {canApprove && (
              <button ref={approveRef} data-testid={`run-${mode}`} data-action className={BUTTON} disabled={busy} onClick={approve}>
                {mode === 'rerun' ? RERUN_LABEL : mode === 'resend' ? 'Try again: resend this run' : approveLabel(r)}
              </button>
            )}
            <button data-testid="run-dont" className={SECOND_BUTTON} disabled={busy} onClick={dontRun}>Don't run</button>
          </div>
          {/* The rerun is itself the approval: its steps in full, beneath it. */}
          {mode === 'rerun' && <div className="mt-4"><RunWill r={rerunRequest(r)} title={`"${RERUN_LABEL}" will:`} testId="run-rerun-will" showPredicted={false} /></div>}
        </>
      )}
    </RunShell>
  );
}
