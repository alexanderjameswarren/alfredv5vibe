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
  DELETE_TEST_PAGE, deletePageOrgProblem, keptTestLines, deleteObjectsView, cannotUndoLines, readsView,
  manifestView, ownManifestProblems, rerunManifestProblems, targetWord, moduleRefusal, MODULE_REFUSAL_LINES,
  REMOVE_CLASS_PAGE, classInputLine, classKeptLine, idFileLeftLine, predictedView, removePageOrgProblem, tempCodeLine,
  isLogic, selectionView, valuesView, checkView, rehearsalView, writesView, batchScopeLine, freshRetry, checkResultsOffer,
  checkResultsFound, runRetriedLine, runCheckResultsLine, runDeployCountLine, deployCountFound, logicPhase, backupRetakenLine, shownTotal,
  checkResultsGone, deployCountClassLine, resendStop, stopReason, resendShown,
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
        {selectedByText(r)}
        <Selection r={r} />
      </dd>
      <ContractRows r={r} />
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

const PRE = 'm-0 mt-1 p-3 bg-white rounded border border-border font-mono text-xs whitespace-pre-wrap break-words';
const num = (n) => n.toLocaleString('en-US');

/** 7b.1 s7 (contract 1): the selection in full: the WHERE, the Ids listed, or the Id file. */
function Selection({ r }) {
  const s = selectionView(r);
  if (!s) return null;
  if (s.kind === 'soql') {
    return (
      <span data-testid="run-selection" data-kind="soql" className="block mt-1">
        <span className="block">Records of <span className="font-mono">{s.object}</span> where:</span>
        <pre data-testid="run-where" className={PRE}>{s.where}</pre>
      </span>
    );
  }
  if (s.kind === 'ids') {
    return (
      <span data-testid="run-selection" data-kind="ids" className="block mt-1">
        <span className="block">{num(s.ids.length)} {s.ids.length === 1 ? 'Id' : 'Ids'} listed:</span>
        <pre data-testid="run-ids" className={PRE}>{s.ids.join(', ')}</pre>
      </span>
    );
  }
  return (
    <span data-testid="run-selection" data-kind="ids_file" className="block mt-1">
      <span data-testid="run-ids-file" className="block">
        {num(s.count)} {s.count === 1 ? 'Id' : 'Ids'} in the file <span className="font-mono break-all">{s.path}</span>, SHA-256 <span className="font-mono font-bold">{shortHash(s.sha256)}</span>
      </span>
      <span className="block font-mono text-xs break-all">{s.sha256}</span>
    </span>
  );
}

/** 7b.1 s7: the request's values (2), success check (4), rehearsal (5), a logic run's writes and scope (7, 3). */
function ContractRows({ r }) {
  const values = valuesView(r);
  const check = checkView(r);
  const reh = rehearsalView(r);
  const writes = writesView(r);
  const scope = batchScopeLine(r);
  const delObjects = deleteObjectsView(r);
  return (
    <>
      {/* 2.rp1 M2b (Q57): a delete page's TEST records by object, deleted in this order, children first. */}
      {delObjects && (
        <>
          <dt className="font-medium">Deletes</dt>
          <dd data-testid="run-delete-objects" className="min-w-0 break-words">
            <span className="block">By object, in this order (children first):</span>
            <ol className="list-decimal pl-6 m-0">
              {delObjects.map((o) => (
                <li key={o.object} data-testid="run-delete-object-row" data-object={o.object}>
                  {num(o.count)} TEST {o.count === 1 ? 'record' : 'records'} of <span className="font-mono">{o.object}</span>
                </li>
              ))}
            </ol>
          </dd>
        </>
      )}
      {values?.one && (
        <>
          <dt className="font-medium">Values</dt>
          <dd data-testid="run-values" data-kind="one" className="min-w-0 break-words">
            {values.one.map((v) => (
              <span key={v.field} data-testid="run-value" data-blank={v.blank ? 'true' : 'false'} className="block">
                <span className="font-mono">{v.field}</span>: <span className={v.blank ? 'italic' : 'font-medium'}>{v.value}</span>
              </span>
            ))}
          </dd>
        </>
      )}
      {values?.per_row && (
        <>
          <dt className="font-medium">Values</dt>
          <dd data-testid="run-values" data-kind="per_row" className="min-w-0 break-words">
            <span className="block">Row by row from <span className="font-mono break-all">{values.per_row.file}</span>, {num(values.per_row.rows)} {values.per_row.rows === 1 ? 'row' : 'rows'}</span>
            <span data-testid="run-values-columns" className="block">Columns: <span className="font-mono">{values.per_row.columns.join(', ')}</span></span>
            <span className="block">SHA-256 <span className="font-mono font-bold">{shortHash(values.per_row.sha256)}</span></span>
            <span className="block font-mono text-xs break-all">{values.per_row.sha256}</span>
          </dd>
        </>
      )}
      {writes && (
        <>
          <dt className="font-medium">Writes</dt>
          <dd data-testid="run-writes" className="min-w-0 break-words">
            {writes.map((w) => <span key={w} data-testid="run-write" className="block font-mono">{w}</span>)}
            <span className="block text-xs">The class writes nothing else; the code review checks it against this list.</span>
          </dd>
        </>
      )}
      {scope && (
        <>
          <dt className="font-medium">Scope</dt>
          <dd data-testid="run-batch-scope" className="min-w-0 break-words">{scope}</dd>
        </>
      )}
      {check && (
        <>
          <dt className="font-medium">Success check</dt>
          <dd data-testid="run-check" data-mode={check.mode} className="min-w-0 break-words">
            {check.mode === 'read_back'
              ? `Every written record is read back at its value${check.default ? ' (the default)' : ''}. Feedback only.`
              : <>
                <span className="block">A separate query, run after the write. Feedback only.</span>
                <span data-testid="run-check-reason" className="block">Why: {check.reason}</span>
                <pre data-testid="run-check-query" className={PRE}>{check.query}</pre>
              </>}
          </dd>
        </>
      )}
      {reh && (
        <>
          <dt className="font-medium">Rehearsal</dt>
          <dd data-testid="run-rehearsal" className="min-w-0 break-words">
            {reh.setup.length > 0 && (
              <span data-testid="run-rehearsal-setup" className="block mb-1">
                <span className="block">Set-up in the sandbox first:</span>
                <ol className="list-decimal pl-6 m-0">
                  {reh.setup.map((s, i) => (
                    // eslint-disable-next-line react/no-array-index-key -- steps can repeat; the order is fixed
                    <li key={i}>Insert <span className="font-mono">{s.object}</span> from <span className="font-mono break-all">{s.file}</span> (SHA-256 <span className="font-mono">{shortHash(s.sha256)}</span>)</li>
                  ))}
                </ol>
              </span>
            )}
            <span className="block">The TEST records it made, by object:</span>
            {/* Contract 5 (revision 22): one line per object, its SELECT under it. */}
            <ul data-testid="run-rehearsal-test-records" className="list-none pl-0 m-0">
              {reh.test_records.map((t) => (
                <li key={t.object} data-testid="run-rehearsal-test-records-row" data-object={t.object} className="mb-1">
                  <span className="font-mono">{t.object}</span>
                  <pre className={PRE}>{t.soql}</pre>
                </li>
              ))}
            </ul>
            <span data-testid="run-rehearsal-expect" className="block mt-1">
              By <span className="font-mono">{reh.key_field}</span>, the selection must pick {reh.pick.length ? reh.pick.join(', ') : 'none'} and skip {reh.skip.length ? reh.skip.join(', ') : 'none'}.
            </span>
          </dd>
        </>
      )}
    </>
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
function StatusLine({ r, run, closed, outcome, checkRun, deployRun = null }) {
  const until = validUntil(r.evidence);
  // s34 (O18), 2.rp1 M2b (Q50, Q57): what the pre-check's runs kept in the sandbox, and apart what a stop left, by object.
  const kept = keptTestLines(r, run);
  // s40 (O36): a stopped or failed logic run that kept its temporary class. 7b.1 s8: unless a passed Check results
  // removed it (and the Id file, each on its own).
  const classKept = run ? classKeptLine(r, outcome, checkRun) : null;
  // s8b (hub m4): a class Deploy and count deployed, before any Start outcome: in production until removed.
  const classDeployed = classKept ? null : deployCountClassLine(r, run ? outcome : null, deployRun);
  // s40b: a file left behind never reads clean; both lines show when both apply.
  const fileLeft = run ? idFileLeftLine(r, outcome, checkRun) : null;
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
      {kept?.kept.map((k) => <p key={k} data-testid="run-kept-test" className="m-0">{k}</p>)}
      {kept?.left.map((k) => <p key={k} data-testid="run-left-test" className="m-0 font-bold">{k}</p>)}
      {classKept && <p data-testid="run-class-kept" className="m-0 font-bold">{classKept}</p>}
      {classDeployed && <p data-testid="run-class-deployed" className="m-0 font-bold">{classDeployed}</p>}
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
      {/* s8b: once a passed Check results removed the class and its test, they are no longer in production. */}
      {r.kept?.temp_code_in_production && (
        <p data-testid="run-kept-code" className="m-0">
          {isLogic(r) && r.page === 'dataop' && checkResultsGone(r, checkRun).class
            ? `Temporary code: ${r.operation?.class?.name} and its test class removed from production by Check results.`
            : `Temporary code in production: ${r.kept.temp_code_in_production}`}
        </p>
      )}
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
function Outcome({ r, outcome, used, checkRun = null }) {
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
  // s8b: what a passed Check results removed since the write recorded its outcome (the class, the Id file, each alone).
  const gone = isLogic(r) && r.page === 'dataop' ? checkResultsGone(r, checkRun) : { class: false, id_file: false };
  return (
    <section data-testid="run-outcome" className={PANEL}>
      <h2 className="text-lg font-bold mb-2">What the run did</h2>
      {view.changed !== null && <p data-testid="run-outcome-changed" className="m-0 mb-2 font-medium">Changed: {records(view.changed)}</p>}
      {/* s40 (O36): a logic run's batch job and how its class got its records. */}
      {/* 7b.1 s8 (contract 7): the job Start started, by Id, and its counts when the run gave them. */}
      {view.job && (
        <p data-testid="run-outcome-job" className="m-0 mb-2 break-words">
          Batch job{view.job.id ? ` ${view.job.id}` : ''}{view.job.started_at ? `, started ${localTime(view.job.started_at)}` : ''}{view.job.batches !== null
            ? `: ${view.job.batches_done.toLocaleString('en-US')} of ${view.job.batches.toLocaleString('en-US')} ${view.job.batches === 1 ? 'batch' : 'batches'} done, ${view.job.errors.toLocaleString('en-US')} ${view.job.errors === 1 ? 'error' : 'errors'}` : ''}.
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
      {!view.remove && view.id_file && (
        <p data-testid="run-outcome-id-file" className="m-0 mb-2">Id file: {gone.id_file ? 'deleted, by Check results' : view.id_file}</p>
      )}
      {/* s8b: a logic write leaves its class for Check results; say where it stands, as the Id file line does. */}
      {!view.remove && isLogic(r) && r.page === 'dataop' && view.job?.id && !view.class_kept && (
        <p data-testid="run-outcome-class" className="m-0 mb-2 break-words">
          Temporary class {r.operation?.class?.name ?? '?'}: {gone.class ? 'removed with its test class, by Check results' : 'still in production'}
        </p>
      )}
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
          {/* 7b.1 s7 (contract 6): the fresh count the checks before the write found, and against the tolerance.
              2.rp1 (hub m65): in neutral words, naming the changed records when the stop lists them. */}
          {view.stopped.fresh && (
            <p data-testid="run-outcome-fresh" data-inside={view.stopped.fresh.inside_tolerance ? 'true' : 'false'} className="m-0 mb-1 font-medium break-words">
              {stopReason(view.stopped.fresh, view.stopped.left_out)}
            </p>
          )}
          {view.stopped.left_out.length > 0 && <LeftOut list={view.stopped.left_out} testid="run-outcome-left-out" />}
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
      {/* 2.rp1 (contract 6, Q42): a resend's own outcome: the count it was sent at, the backup, and what it left out. */}
      {view.resend && (
        <div data-testid="run-outcome-resend" data-backup-retaken={view.resend.backup_retaken ? 'true' : 'false'}>
          <p className="m-0 mb-1 font-medium break-words">
            Resent at count {num(view.resend.count)}. {view.resend.backup_retaken ? 'The backup was retaken just before the write.' : 'The backup was not retaken.'}
          </p>
          {view.resend.left_out.length > 0
            ? <LeftOut list={view.resend.left_out} testid="run-outcome-resend-left-out" lead="Left out of the resend:" />
            : <p className="m-0 mb-1">No record was left out.</p>}
        </div>
      )}
    </section>
  );
}

/**
 * 2.rp1 (contract 6, Q52): records a resend leaves out, each with who changed it and when. A long list scrolls in its
 * own box so the page stays readable on a phone.
 */
const LEFT_OUT_WORDS = { gone: 'gone', edited: 'edited', new: 'new', unknown: 'unknown' };
function LeftOut({ list, testid, lead = 'Changed since the pre-check, so left out:' }) {
  return (
    <div data-testid={testid} className="mb-2">
      <p className="m-0 mb-1">{lead} {records(list.length)}</p>
      <div className="max-h-72 overflow-auto border border-border rounded">
        <table className="w-full border-collapse text-sm">
          <thead><tr className="text-left border-b border-border"><th className="px-2 py-1 font-medium">Id</th><th className="px-2 py-1 font-medium">What</th><th className="px-2 py-1 font-medium">Changed by</th><th className="px-2 py-1 font-medium">When</th></tr></thead>
          <tbody>
            {list.map((x, i) => (
              // eslint-disable-next-line react/no-array-index-key -- an Id can repeat across kinds; the order is fixed
              <tr key={i} data-testid="run-left-out-row" data-kind={x.kind} className="border-b border-border">
                <td className="px-2 py-1 font-mono break-all">{x.Id}</td><td className="px-2 py-1">{LEFT_OUT_WORDS[x.kind]}</td>
                <td className="px-2 py-1 break-words">{x.changed_by}</td><td className="px-2 py-1">{localTime(x.changed_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** 7b.1 s8 (contract 7): the Deploy and count run, as the preview's deploy_count gives it: its code checks and count. */
function DeployCountRun({ dc, r }) {
  const end = runEnd(dc);
  const found = deployCountFound(dc.found);
  const state = notStarted(dc) ? 'not_started' : end ? end.state : dc.picked_up_at ? 'running' : 'waiting';
  const word = { not_started: "Not started: the desktop helper didn't pick it up within 15 minutes.", running: `running, picked up ${localTime(dc.picked_up_at)}`,
    waiting: `asked for ${localTime(dc.consumed_at)}, waiting for the desktop helper` }[state] ?? `${end.word}, ${localTime(dc.finished_at)}`;
  return (
    <section data-testid="run-deploy-count-run" data-state={state} className={PANEL}>
      <h2 className="text-lg font-bold mb-2">Deploy and count: {word}</h2>
      {end?.reason && <p data-testid="run-deploy-count-reason" className="m-0 mb-1 break-words">Reason: {end.reason}</p>}
      {found?.checks.length > 0 && (
        <ul data-testid="run-code-checks" className="list-none pl-0 m-0 mb-2 break-words">
          {found.checks.map((c) => (
            <li key={c.check} data-testid="run-code-check" data-check={c.check} data-pass={c.pass ? 'true' : 'false'} className="mb-1">
              <span className="font-bold">{c.pass ? 'PASS' : 'FAIL'}</span>: {c.words}.{c.detail ? ` ${c.detail}` : ''}
            </li>
          ))}
        </ul>
      )}
      {found?.count !== null && found?.count !== undefined && (
        <p data-testid="run-deploy-count-found" className="m-0 font-medium">Count: {num(found.count)} {found.count === 1 ? 'record' : 'records'} (this page: {num(shownTotal(r))}).</p>
      )}
      {end && end.state !== 'pass' && <p className="m-0 mt-1 break-words">Nothing was written. Start isn't offered until Deploy and count passes.</p>}
    </section>
  );
}

function CheckResultsRun({ cr }) {
  const end = runEnd(cr);
  const found = checkResultsFound(cr.found);
  const state = notStarted(cr) ? 'not_started' : end ? end.state : cr.picked_up_at ? 'running' : 'waiting';
  const word = { not_started: "Not started: the desktop helper didn't pick it up within 15 minutes.", running: `running, picked up ${localTime(cr.picked_up_at)}`,
    waiting: `asked for ${localTime(cr.consumed_at)}, waiting for the desktop helper` }[state] ?? `${end.word}, ${localTime(cr.finished_at)}`;
  return (
    <section data-testid="run-check-results-run" data-state={state} className={PANEL}>
      <h2 className="text-lg font-bold mb-2">Check results: {word}</h2>
      {end?.reason && <p data-testid="run-check-results-reason" className="m-0 mb-1 break-words">Reason: {end.reason}</p>}
      {found && (
        <ul data-testid="run-check-results-found" className="list-disc pl-6 m-0 break-words">
          {found.job && <li>Batch job: {found.job.status}, {num(found.job.batches_done)} of {num(found.job.batches)} {found.job.batches === 1 ? 'batch' : 'batches'} done, {num(found.job.errors)} {found.job.errors === 1 ? 'error' : 'errors'}</li>}
          {found.read_back && <li>Read back: {num(found.read_back.matched)} of {num(found.read_back.checked)} records as declared</li>}
          {found.removed && <li>Removed: {found.removed.length ? found.removed.join(', ') : 'nothing'}</li>}
          {found.id_file && <li>Id file: {found.id_file}</li>}
        </ul>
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
  // 2.rp1 (contract revision 19): a resend link's stop. Unused, the link offers only the typed count (its own Approve,
  // switchboard_resend_run_link); consume refuses Approve on it, so the page never offers that.
  const resendLink = loaded?.resend ?? null;
  const resendUnused = Boolean(resendLink) && !run?.consumed_at;
  const offered = resendUnused || closed || waiting || used || rerunWaiting || (expired && (written || logic)) ? null : expired ? 'rerun' : unpicked ? 'resend' : 'approve';
  // s16: the real source marks a write whose shown count isn't the database's; that page offers no Approve.
  const countRefused = offered === 'approve' && typeof r?.count_mismatch === 'string' ? r.count_mismatch : null;
  // s50 (spec 17.28.4): without the module's manifest the page offers no Approve, no Try again and no rerun; without
  // a valid rerun_manifest, no rerun (spec 17.28.3).
  const manifestOff = r ? ownManifestProblems(r) : [];
  const rerunOff = offered === 'rerun' && r ? rerunManifestProblems(r) : [];
  const mode = countRefused || manifestOff.length || rerunOff.length ? null : offered;
  // 7b.1 s8 (contract 7): a logic data operation's unused link offers Deploy and count first, then Start (this Approve,
  // with the typed count) once that passed; nothing while it waits or runs, or when the count it found isn't the page's.
  const deployRun = loaded?.deploy_count ?? null;
  const logicStep = mode === 'approve' ? logicPhase(r, deployRun) : null;
  const action = logicStep?.phase === 'deploy' ? 'deploy_count'
    : logicStep && (logicStep.phase === 'deploy_waiting' || logicStep.moved) ? null : mode;
  const quiet = waiting || used || rerunWaiting;
  // 7b.1 s7: a logic data operation's ended run offers "Check results" (contract 7), its own request. 2.rp1 (contract
  // revision 19): a stop before the write is resent on a resend link, which takes the retyped count (option B); the
  // stopped run's page says to ask Claude for one, and closes once one was used (resent_at).
  const checkRun = loaded?.check_results ?? null;
  const stopped = used && !closed && !expired ? freshRetry(r, run, loaded.outcome) : null;
  // Cold review s18b: once the resend records its own outcome this page has none, so resent_at alone says it.
  const resentAt = used && typeof loaded?.resent_at === 'string' ? loaded.resent_at : null;
  const stop = resendUnused && !closed && !expired ? resendStop(resendLink) : null;
  // s18d: a resend link's page shows the fresh count everywhere (the stop's, or once sent its run's), never the approved
  // one; the stored request still drives every check.
  const resendCount = resendLink ? resendStop(resendLink)?.count ?? (Number.isInteger(run?.count) ? run.count : null) : null;
  const shown = resendCount !== null ? resendShown(r, resendCount) : r;
  const retry = stop?.current ? stop : null;
  const crOffer = used && !closed && !stopped ? checkResultsOffer(r, run, loaded.outcome, checkRun) : null;
  const extra = retry ? 'retry_count' : crOffer ? 'check_results' : null;
  // One value decides both the action button and the red bar.
  const canApprove = Boolean(r) && ((Boolean(action) && !quiet) || Boolean(extra)) && ready && !sent && !cancelled;
  // The "Desktop not ready" section with Check again: the desktop answered "not ready" and the page offers an action.
  const notReady = Boolean(r) && (Boolean(action) || Boolean(extra)) && Boolean(desktop) && !ready && !sent && !cancelled;
  const [typed, setTyped] = useState('');
  const typedOk = extra !== 'retry_count' || (/^\s*\d+\s*$/.test(typed) && Number(typed) === retry.count);
  // 7b.1 s8: Start takes the count Alex types, the one Deploy and count found (and the page's).
  const [startTyped, setStartTyped] = useState('');
  const startOk = logicStep?.phase !== 'start' || (/^\s*\d+\s*$/.test(startTyped) && Number(startTyped) === shownTotal(r));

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
      try {
        out = action === 'deploy_count' ? await source.deployCount() : mode === 'resend' ? await source.resend() : await source.approve();
      } finally { setRunning(false); }
      // A correction's Approve (as_rerun) returns the reruns' action, the pre-check, not the run: no action-id mark.
      if (typeof out?.action_id === 'string' && out.action_id && !out.as_rerun) setActionId(out.action_id);
      setSent(out);
    } catch (e) {
      setNote(refusalNote(e, 'Nothing was approved.'));
    }
  });

  // 7b.1 s7: option B's retyped count (2.rp1: on a resend link), or Check results. The desktop is asked once more at
  // the click (Q9).
  const runExtra = once(async () => {
    try {
      if (extra === 'retry_count' && pageExpired(r)) { setExpiredAtClick(true); return; }
      const d = await ask();
      setDesktop(d);
      setRechecked(true);
      if (d?.answer !== 'running') { setFocusTo('check'); return; }
      setRunning(true);
      let out;
      try { out = extra === 'retry_count' ? await source.retryCount(retry.count) : await source.checkResults(); } finally { setRunning(false); }
      if (typeof out?.action_id === 'string' && out.action_id) setActionId(out.action_id);
      setSent({ ...out, extra, count: extra === 'retry_count' ? retry.count : undefined });
    } catch (e) {
      setNote(refusalNote(e, 'Nothing was sent.'));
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
  const banners = closed ? { production: null, sandbox: null, [targetWord(r)]: 'Nothing changes: this kind of run is no longer offered.' } : bannerLines(mode === 'rerun' ? rerunRequest(r) : shown);
  const sentence = closed ? null : countSentence(shown);
  // A closed undo says "Undo: not offered" in its status line; a second "Undo:" line would only repeat it.
  const undo = closed ? null : undoLine(r);
  const linkId = loaded.link_id;

  return (
    <RunShell source={source} approvable={canApprove}>
      <OrgBanners production={banners.production} sandbox={banners.sandbox} />
      {/* data-settled: the request and the desktop's first answer are both in, so the page is drawn whole. */}
      {/* s52: a retired kind's stored headline (e.g. "RESTORES … FROM THE RECYCLE BIN") would promise a run that never comes. */}
      <p data-testid="run-headline" data-settled={desktop ? 'true' : 'false'} className="font-bold text-dark mb-2 break-words">{closed ? 'NO LONGER OFFERED' : shown.headline}</p>
      <p className="text-sm text-dark">Project</p>
      <p
        className="font-mono text-dark mb-4 break-all" data-switchboard-project={r.project_code} data-switchboard-kind={marked ? 'run' : 'simulation'}
        data-switchboard-pretend={pretend ? '' : undefined}
        data-switchboard-running={marked && running ? '' : undefined} data-switchboard-action-id={marked && actionId ? actionId : undefined}
      >{r.project_code}</p>
      <h2 data-testid="run-phase-header" className="text-xl font-bold text-dark mb-1">{PHASE_HEADERS[r.page]}</h2>
      <p data-testid="run-client-org" className="text-dark mb-4 break-words">{clientOrgLine(r)}</p>
      {sentence && <p data-testid="run-count-sentence" className="text-2xl font-bold text-dark mb-3 break-words">{sentence}</p>}
      <ProblemBox r={shown} closed={closed} />
      <StatusLine r={r} run={used ? run : null} closed={closed} outcome={loaded.outcome} checkRun={loaded.check_results ?? null} deployRun={deployRun} />
      <Outcome r={r} outcome={loaded.outcome} used={used} checkRun={loaded.check_results ?? null} />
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
      {!closed && <ReadsWrites r={shown} problems={manifestOff} offered={Boolean(offered)} />}
      {/* A closed undo will run nothing, so "This run will:" is left out (A7). */}
      {!closed && <RunWill r={shown} />}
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
      {expired && !closed && !quiet && !sent && !cancelled && !unpicked && !resendUnused && (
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

      {/* 7b.1 s8 (contract 6): a resend at a new count took a fresh backup. */}
      {!closed && backupRetakenLine(r, run) && <p data-testid="run-backup-retaken" className="mb-4 text-dark font-medium break-words">{backupRetakenLine(r, run)}</p>}
      {/* 7b.1 s8 (contract 7): the logic run's Deploy and count request: the code checks and the count, before Start. */}
      {deployRun && isLogic(r) && r.page === 'dataop' && <DeployCountRun dc={deployRun} r={r} />}
      {logicStep?.moved && !sent && !cancelled && (
        <p data-testid="run-start-moved" role="alert" className={`${PANEL} break-words`}>
          Deploy and count found {num(logicStep.count)} {logicStep.count === 1 ? 'record' : 'records'}, not this page's {num(shownTotal(r))}, so Start isn't offered. Nothing was written. Ask Claude about the count.
        </p>
      )}
      {/* 7b.1 s7 (contract 7): the logic run's Check results request, once asked for: how it went, and what it found. */}
      {checkRun && isLogic(r) && <CheckResultsRun cr={checkRun} />}
      {/* 2.rp1 (contract revision 19): the stopped run's page takes no count; a resend link does. */}
      {(stopped || resentAt) && (
        <p data-testid="run-resend-ask" data-resent={resentAt ? 'true' : 'false'} className="mb-4 text-dark font-medium break-words">
          {resentAt
            ? `Resent on its own link, ${localTime(resentAt)}: this page is closed, and that link's page follows the resend.`
            : 'Stopped before the write: nothing changed. To resend it at the fresh count, ask Claude for a resend link; you type the count there.'}
        </p>
      )}
      {resendUnused && !retry && !sent && !closed && (
        <p data-testid="run-resend-gone" className="mb-4 text-dark font-medium break-words">
          {expired
            ? 'This resend link has nothing to resend: the checks expired. Ask Claude to run the pre-check again.'
            : 'This resend link has nothing to resend: another run replaced the stop it resends, or something changed since. Ask Claude.'}
        </p>
      )}
      {extra && !cancelled && (
        <section data-testid={extra === 'retry_count' ? 'run-retry' : 'run-check-results'} className={PANEL}>
          {extra === 'retry_count' ? (
            <>
              <h2 className="text-lg font-bold mb-2">Resend the data operation at the fresh count</h2>
              <p data-testid="run-retry-fresh" data-inside={retry.inside_tolerance ? 'true' : 'false'} className="m-0 mb-2 break-words font-medium">
                The last run stopped before the write: nothing changed. {stopReason(retry, retry.left_out)}
              </p>
              {retry.left_out.length > 0 && <LeftOut list={retry.left_out} testid="run-retry-left-out" lead="The resend leaves out:" />}
              <p className="m-0 mb-2 break-words">
                To run it again at that count, type it below. It goes as a new request (a new PIN on a vaulted org): the checks before the write run again first, and stop it again if anything differs.
              </p>
              {!sent && (
                <label className="block mb-3">
                  <span className="block text-sm font-medium mb-1">Type the count, {num(retry.count)}</span>
                  <input
                    data-testid="run-retry-count" inputMode="numeric" value={typed} disabled={busy}
                    onChange={(e) => setTyped(e.target.value)} className="w-40 p-2 rounded border border-border font-mono"
                  />
                </label>
              )}
            </>
          ) : (
            <>
              <h2 className="text-lg font-bold mb-2">Check results</h2>
              <p className="m-0 mb-2 break-words">Send this once the batch job's email has arrived. It is the logic run's third request: it changes no record.</p>
              <ul data-testid="run-check-results-will" className="list-disc pl-6 m-0 mb-3 break-words">
                <li>Read the batch job by its Id: its status, batches and errors.</li>
                <li>Read back what the Writes row declares, on the records the class was given or found.</li>
                <li>Remove the temporary class {r.operation?.class?.name ?? '?'} and its test class {r.operation?.class?.test_class ?? '?'} from {targetOrg(r)?.alias ?? '?'}.</li>
                {r.operation?.class?.input === 'ids' && <li>Delete the Id file the run uploaded.</li>}
              </ul>
              {crOffer === 'again' && <p className="m-0 mb-3 break-words">The last Check results didn't pass, so it is offered again. "Remove the temporary code" is still the fallback.</p>}
            </>
          )}
          {sent ? (
            <div data-testid="run-sent" data-mode={extra}>
              <p className="font-medium m-0 mb-1">{pretend ? 'Pretend: ' : sim ? 'Simulated: ' : ''}{extra === 'retry_count' ? `Resent to the desktop helper at count ${num(sent.count)}` : 'Check results sent to the desktop helper'}</p>
              <p data-testid="run-sent-text" className="m-0 mb-3 break-words">
                {pretend ? 'Sent as a pretend run: its data is made up and no org is touched. It must pick the run up within 15 minutes.'
                  : sim ? 'Nothing was sent: this is a simulation, and no org was touched.' : 'It must pick the run up within 15 minutes.'}
              </p>
              <ResultLine
                line={lineOf(sent, extra === 'retry_count' ? runRetriedLine(linkId, sent.count, pretend) : runCheckResultsLine(linkId, pretend))}
                sim={sim} pretend={pretend} linkId={linkId} wake
              />
            </div>
          ) : notReady ? (
            <section data-testid="run-desktop-not-ready" aria-labelledby="run-desktop-not-ready-heading" className={NOT_READY_BOX}>
              <h2 id="run-desktop-not-ready-heading" className="text-lg font-bold mb-1">Desktop not ready</h2>
              <p data-testid="run-desktop" role="status" data-answer={checking ? 'checking' : desktop.answer} className="m-0 mb-3 break-words">
                {checking ? 'Checking the desktop…' : notReadyReason(desktop, rechecked)}
              </p>
              <button ref={checkAgainRef} data-testid="run-check-again" className={BUTTON} disabled={busy} onClick={checkAgain}>Check again</button>
            </section>
          ) : canApprove ? (
            <button ref={approveRef} data-testid={`run-${extra === 'retry_count' ? 'retry' : 'check-results'}-button`} data-action className={BUTTON} disabled={busy || !typedOk} onClick={runExtra}>
              {extra === 'retry_count' ? `Run the data operation again at ${num(retry.count)}` : 'Check results'}
            </button>
          ) : null}
        </section>
      )}

      {!closed && !quiet && !(resendUnused && !retry) && (
        <section data-testid="run-after" className="mb-4 text-sm text-dark min-w-0">
          {/* s18d: a resend link has no Approve; its button sends. */}
          <h2 className="text-lg font-bold mb-2">{shown.resend_shown ? 'After you send' : 'After you approve'}</h2>
          {/* In rerun mode the action on offer is the pre-check, so these lines describe it. */}
          <ul className="list-disc pl-6 space-y-1 m-0 break-words">{afterApproveLines(mode === 'rerun' ? rerunRequest(r) : shown).map((l) => <li key={l}>{l}</li>)}</ul>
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
      ) : quiet || resendUnused ? null : sent ? (
        <div data-testid="run-sent" data-mode={action ?? mode} className={PANEL}>
          <p className="font-medium m-0 mb-1">
            {pretend ? 'Pretend: ' : sim ? 'Simulated: ' : ''}{sent.deploy_count ? 'Deploy and count sent to the desktop helper' : sent.rerun ? 'The pre-check and rehearsal were sent to the desktop helper' : sent.as_rerun ? 'The checks to run again were sent to the desktop helper' : sent.resent ? 'Resent to the desktop helper' : 'Sent to the desktop helper'}
          </p>
          <p data-testid="run-sent-text" className="m-0 mb-3 break-words">
            {/* s28: a pretend run really goes to the helper, which makes its data up. */}
            {pretend ? 'Sent as a pretend run: its data is made up and no org is touched. It must pick the run up within 15 minutes. '
              : sim ? 'Nothing was sent: this is a simulation, and no org was touched. ' : 'It must pick the run up within 15 minutes. '}
            {sent.rerun || sent.as_rerun ? 'Once they pass, this same page offers the data operation.' : ''}
            {sent.deploy_count ? 'Nothing is written yet: once the code checks pass and the count is back, this page offers Start.' : ''}
          </p>
          {/* as_rerun on an Approve: the database recorded a correction's Approve as its reruns (251), not the write.
              The expired-checks rerun (mode rerun) also replies as_rerun, and keeps the bare line. */}
          <ResultLine
            line={lineOf(sent, sent.deploy_count ? runDeployCountLine(linkId, pretend) : sent.resent ? runResentLine(linkId, pretend) : mode === 'approve' && sent.as_rerun && !sent.rerun ? runRerunsLine(linkId, pretend) : runLine(linkId, pretend))}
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
          {/* 7b.1 s8: Start's typed count, once Deploy and count passed. */}
          {logicStep?.phase === 'start' && !logicStep.moved && canApprove && (
            <label className="block mb-3">
              <span className="block text-sm font-medium mb-1">Type the count, {num(shownTotal(r))}, to start the batch</span>
              <input
                data-testid="run-start-count" inputMode="numeric" value={startTyped} disabled={busy}
                onChange={(e) => setStartTyped(e.target.value)} className="w-40 p-2 rounded border border-border font-mono"
              />
            </label>
          )}
          <ReasonInput value={reason} onChange={setReason} disabled={busy} />
          <div className="flex flex-col sm:flex-row gap-3">
            {canApprove && (
              <button ref={approveRef} data-testid={`run-${action === 'deploy_count' ? 'deploy-count' : mode}`} data-action className={BUTTON} disabled={busy || !startOk} onClick={approve}>
                {action === 'deploy_count' ? (logicStep.again ? 'Deploy and count again' : 'Deploy and count')
                  : logicStep?.phase === 'start' ? `Start: run the batch on ${num(shownTotal(r))} ${shownTotal(r) === 1 ? 'record' : 'records'}`
                    : mode === 'rerun' ? RERUN_LABEL : mode === 'resend' ? 'Try again: resend this run' : approveLabel(r)}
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
