import { Fragment, useEffect, useRef, useState } from 'react';
import {
  BUTTON, DIFF_ADD, DIFF_DEL, DIFF_ROW, LOCKED_INPUT, LOCKED_TICK, NOTE_BOX, NOT_READY_BOX, PANEL, REASON_INPUT, ResultLine, RunShell,
  SECOND_BUTTON, isSimulation, localTime, refusalNote, shortHash,
} from './look';
import { REVIEW_TEXT_MAX, codeReviewProblems, fileProblemLabels, notesOffChange, reviewChangesLine, reviewQuestionLine, reviewReviewedLine } from './runContract';
import { desktopLine, notReadyReason } from './desktopCheck';
import { hunks, noteAnchor } from './codeDiff';

// sb3_pages-h6v A6: the Salesforce code review page (spec 3.2 f). One scroll: the findings, then each file's diff,
// parsed from the desktop helper's patch at the full commit (7b.1 s9, contract 11), with Claude's notes above the
// changes they explain. It reads through a source when the page opens and when Alex clicks; nothing runs on a timer.

const NO_ANSWER = { answer: 'no_answer', panel: false, helper: false };
export const TEXT_LABEL = 'Your question or the change needed (sent to the thread)';
export const SUPERSEDED = 'The code has changed since this review. A new review comes after the next rehearsal.';

/** One diff row: a marker column (+, -, space), the line numbers, the text. */
function Row({ row }) {
  const cls = row.type === 'add' ? DIFF_ADD : row.type === 'del' ? DIFF_DEL : '';
  const mark = row.type === 'add' ? '+' : row.type === 'del' ? '-' : ' ';
  return (
    <div data-testid="review-row" data-type={row.type} data-new-line={row.newNo ?? ''} className={`flex ${cls}`}>
      <span aria-hidden="true" className="w-6 shrink-0 text-right pr-1 text-muted-foreground font-mono text-xs">{row.oldNo ?? ''}</span>
      <span aria-hidden="true" className="w-6 shrink-0 text-right pr-1 text-muted-foreground font-mono text-xs">{row.newNo ?? ''}</span>
      <span aria-hidden="true" className="w-4 shrink-0 font-mono text-xs">{mark}</span>
      {/* Read aloud: whether the line was added or removed, and its line number; colour and marker are visual only. */}
      {row.type !== 'same' && <span className="sr-only">{row.type === 'add' ? `added, line ${row.newNo}: ` : `removed, old line ${row.oldNo}: `}</span>}
      <span className={`${DIFF_ROW} pr-2`}>{row.text || ' '}</span>
    </div>
  );
}

/** Claude's note: pale orange, on the page only, never in the code. A deleted file's line is its old line. */
function Note({ note, deleted = false, inCode = true }) {
  return (
    // Inside a code box that scrolls sideways, a note stays in view at the left and wraps as prose.
    <div data-testid="review-note" data-file={note.path} data-line={note.line} className={`${NOTE_BOX} my-1 ${inCode ? 'sticky left-0 max-w-[100cqw] whitespace-normal' : ''}`}>
      <p className="m-0 font-medium">Claude's note, {note.problem_label}, {deleted ? 'old line' : 'line'} {note.line}</p>
      <p className="m-0 break-words whitespace-pre-line">{note.text}</p>
    </div>
  );
}

/** Rows with each note set directly above the change it explains (noteAnchor: before any removed lines). */
function Rows({ rows, notes, file }) {
  const at = new Map();
  notes.forEach((n) => {
    const i = noteAnchor(rows, n, file);
    if (i >= 0) at.set(i, [...(at.get(i) ?? []), n]);
  });
  return rows.map((row, i) => (
    <Fragment key={`${row.type}-${row.oldNo}-${row.newNo}-${i}`}>
      {(at.get(i) ?? []).map((n, k) => <Note key={`${n.path}-${n.line}-${k}`} note={n} deleted={file.status === 'deleted'} />)}
      <Row row={row} />
    </Fragment>
  ));
}

/** What git says happened to the file. */
const statusWords = (f) => (f.status === 'added' ? 'Added file' : f.status === 'deleted' ? 'Deleted file'
  : f.status === 'renamed' ? `Renamed from ${f.old_path}` : 'Changed file');

/** One file: header with its status and problem labels, then the patch's hunks with the unchanged lines between counted. */
function FileDiff({ file, notes, labels }) {
  const parts = hunks(file);
  const mine = notes.filter((n) => n.path === file.path);
  return (
    <section data-testid="review-file" data-path={file.path} data-status={file.status} className={`${PANEL} min-w-0`}>
      <h3 className="font-mono text-sm font-bold break-all m-0">{file.path}</h3>
      <p data-testid="review-file-labels" className="m-0 mb-2 text-sm break-all">
        {statusWords(file)}
        {labels.length ? ` · ${labels.join(', ')}` : ''}
      </p>
      {/* An added file's notes sit at the very top, above line 1 (A7). */}
      {file.status === 'added' && mine.map((n, k) => <Note key={`${n.path}-${n.line}-${k}`} note={n} inCode={false} />)}
      {parts.length === 0 ? (
        <p data-testid="review-no-lines" className="m-0 text-sm text-dark">No lines changed{file.status === 'renamed' ? ': only its name' : ''}.</p>
      ) : (
        // Only this box scrolls sideways when a line is longer than the window; code never wraps. The box is a size
        // container, so a note inside is at most the box's own width (100cqw).
        <div data-testid="review-code" className="bg-white rounded border border-border overflow-x-auto [container-type:inline-size]">
          <div className="w-max min-w-full">
            {parts.map((hk, i) => (
              <div key={i} data-testid="review-hunk">
                {hk.hiddenBefore > 0 && <p className="m-0 px-2 py-1 text-xs text-muted-foreground bg-primary-bg">{hk.hiddenBefore} unchanged {hk.hiddenBefore === 1 ? 'line' : 'lines'}</p>}
                <Rows rows={hk.rows} notes={file.status === 'added' ? [] : mine} file={file} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/** Until the desktop helper sends its diff at the reviewed commit, there is nothing to review (contract 11). */
export const WAITING_DIFF = "Waiting for the desktop helper's diff";

/** B4: the function's own line when its reply has one (a simulation's carries "SIMULATION "), else the page's. */
const lineOf = (reply, fallback) => (typeof reply?.line === 'string' && reply.line ? reply.line : fallback);

export default function CodeReviewPage({ source }) {
  const sim = isSimulation(source);
  const [loaded, setLoaded] = useState(null);
  const [error, setError] = useState(null);
  const [desktop, setDesktop] = useState(null);
  const [rechecked, setRechecked] = useState(false);
  const [acks, setAcks] = useState({});
  const [text, setText] = useState('');
  const [lines, setLines] = useState([]);
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  // Read once when the page opens: the review, then the desktop. Never again by itself.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const page = await source.load();
        if (!live) return;
        setLoaded(page);
        // Acknowledgements kept from an earlier visit (or an earlier question) come with the review.
        setAcks(page.review?.acknowledged ?? {});
        // B4: a review already answered (a revisit) shows its answer, with nothing to click.
        if (page.review?.status === 'reviewed') setDone('reviewed');
        else if (page.review?.status === 'changes_required') setDone('changes');
        const d = await source.checkDesktop().catch(() => NO_ANSWER);
        if (live) setDesktop(d);
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => { live = false; };
  }, [source]);

  const inFlight = useRef(false);
  const once = (fn) => async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNote(null);
    try { await fn(); } catch (e) { setNote(refusalNote(e, 'Nothing was sent.')); } finally { inFlight.current = false; setBusy(false); }
  };

  const cr = loaded?.review;
  const problems = cr ? codeReviewProblems(cr) : [];
  const superseded = Boolean(cr?.superseded_by);
  const diff = cr?.diff && typeof cr.diff === 'object' ? cr.diff : null;
  const forYou = cr?.findings?.for_you ?? [];
  const allAcked = forYou.every((f) => acks[f.id]);
  const ready = desktop?.answer === 'running';
  // "I reviewed this code" and the red bar: one value. Greyed (still offered) until every finding is acknowledged.
  // Off until the diff arrives (contract 11).
  const canReview = Boolean(cr) && !problems.length && !superseded && !done && ready && Boolean(diff);
  const notReady = Boolean(cr) && !problems.length && !superseded && !done && Boolean(desktop) && !ready;
  const hasText = text.trim().length > 0;
  const linkId = loaded?.link_id;

  const checkAgain = once(async () => {
    setDesktop(await source.checkDesktop().catch(() => NO_ANSWER));
    setRechecked(true);
  });
  // The ticks as they are now, for a click that waited on the desktop (the inputs are disabled meanwhile, too).
  const acksNow = useRef(acks);
  acksNow.current = acks;
  const doneRef = useRef(null);
  useEffect(() => { if (done) doneRef.current?.focus(); }, [done]);

  const reviewed = once(async () => {
    // At the click (Q9): the desktop once more; not ready approves nothing.
    const d = await source.checkDesktop().catch(() => NO_ANSWER);
    setDesktop(d);
    setRechecked(true);
    const a = acksNow.current;
    if (d.answer !== 'running' || !forYou.every((f) => a[f.id]) || !diff) return;
    const line = reviewReviewedLine(linkId);
    const out = await source.reviewed(a);
    setLines((l) => [...l, lineOf(out, line)]);
    setDone('reviewed');
  });
  // The ticks and notes go with every answer, so they are kept on the review across questions and visits.
  const question = once(async () => {
    const t = text.trim();
    const line = reviewQuestionLine(linkId, t);
    const out = await source.question(t, acksNow.current);
    // The review stays open on the same commit; the ticks are kept.
    setLines((l) => [...l, lineOf(out, line)]);
    setText('');
  });
  const changes = once(async () => {
    const t = text.trim();
    const line = reviewChangesLine(linkId, t);
    const out = await source.changes(t, acksNow.current);
    setLines((l) => [...l, lineOf(out, line)]);
    setDone('changes');
  });

  if (error) return <RunShell source={source}><p data-testid="run-error" className="text-dark break-words">{error}</p></RunShell>;
  if (!cr) return <RunShell source={source}><p className="text-muted">Loading…</p></RunShell>;
  // A refused review shows why, and nothing else: no findings, no code, no buttons.
  if (problems.length) {
    return (
      <RunShell source={source}>
        <p data-testid="run-headline" data-settled="true" className="font-bold text-dark mb-2 break-words">{cr.headline}</p>
        <div data-testid="review-problems" role="alert" className={NOT_READY_BOX}>
          <p className="font-bold m-0 mb-1">This review can't be shown</p>
          <ul className="list-disc pl-6 m-0">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      </RunShell>
    );
  }

  const notes = Array.isArray(cr.notes) ? cr.notes : [];
  const offChange = notesOffChange(cr);
  return (
    <RunShell source={source} approvable={canReview} wide>
      <p data-testid="run-headline" data-settled={desktop ? 'true' : 'false'} className="font-bold text-dark mb-2 break-words">{cr.headline}</p>
      <p className="text-sm text-dark">Project</p>
      <p className="font-mono text-dark mb-4 break-all" data-switchboard-project={cr.project_code} data-switchboard-kind={sim ? 'simulation' : 'review'}>{cr.project_code}</p>
      <h2 className="text-xl font-bold text-dark mb-1">Code review</h2>
      <p data-testid="review-status" className="text-sm text-dark mb-4 break-words">
        {cr.repo ?? diff?.repo}: commit <span data-testid="review-commit" className="font-mono font-bold break-all">{cr.commit_full}</span>, passed the rehearsal {localTime(cr.rehearsed_at)}.
        {diff && <> Diff against <span className="font-mono break-all">{diff.base_commit}</span>{cr.diff_at ? `, sent by the desktop helper ${localTime(cr.diff_at)}` : ''}.</>}
        {superseded && <> Newer commit <span className="font-mono font-bold">{shortHash(cr.superseded_by)}</span>.</>}
      </p>

      {superseded && (
        <div data-testid="review-superseded" className={PANEL}>
          <p className="font-bold m-0">{SUPERSEDED}</p>
        </div>
      )}

      <section data-testid="review-findings" className="mb-4 text-sm text-dark min-w-0">
        <h2 className="text-lg font-bold mb-2">Fixed by the CLI</h2>
        <ul className="list-disc pl-6 space-y-1 mb-3">
          {(cr.findings?.fixed_by_cli ?? []).map((f) => <li key={f.id} data-testid="review-fixed" className="break-words">{f.text}</li>)}
        </ul>
        <h2 className="text-lg font-bold mb-2">For you</h2>
        <ul className="space-y-3 m-0 p-0 list-none">
          {forYou.map((f) => (
            <li key={f.id} data-testid="review-for-you" data-id={f.id} className="break-words">
              <p className="m-0 mb-1">{f.text}{f.path ? <span className="block font-mono text-xs break-all">{f.path}{f.line ? `, line ${f.line}` : ''}</span> : null}</p>
              {/* Superseded: visibly locked (greyed, dashed, not-allowed), with the reason beside the tick (A7). */}
              <label data-locked={superseded ? 'true' : 'false'} className={`inline-flex items-center gap-2 min-h-[44px] ${superseded ? 'text-gray-500 cursor-not-allowed' : ''}`}>
                <input type="checkbox" data-testid="review-ack" aria-label={`Acknowledge: ${f.text}`} checked={Boolean(acks[f.id])} disabled={busy || superseded || Boolean(done)}
                  className={superseded ? LOCKED_TICK : 'disabled:opacity-50'}
                  onChange={(e) => setAcks((a) => { const next = { ...a }; if (e.target.checked) next[f.id] = { note: a[f.id]?.note ?? '' }; else delete next[f.id]; return next; })} />
                Acknowledge
                {superseded && <span data-testid="review-locked" className="text-xs">(locked: this review is superseded)</span>}
              </label>
              <input type="text" aria-label={`Note on: ${f.text}`} data-testid="review-ack-note" maxLength={200} placeholder="Note (optional)"
                className={`${REASON_INPUT} mt-1 ${superseded ? LOCKED_INPUT : 'disabled:opacity-60'}`} value={acks[f.id]?.note ?? ''} disabled={busy || !acks[f.id] || superseded || Boolean(done)}
                onChange={(e) => setAcks((a) => ({ ...a, [f.id]: { note: e.target.value } }))} />
            </li>
          ))}
        </ul>
      </section>

      {diff
        ? <>
          {(Array.isArray(diff.files) ? diff.files : []).map((f) => <FileDiff key={f.path} file={f} notes={notes} labels={fileProblemLabels(cr, f.path)} />)}
          {/* s9 (cold review): a note the diff doesn't place is shown here, never lost and never blocking the page. */}
          {offChange.length > 0 && (
            <section data-testid="review-notes-off" className={`${PANEL} min-w-0`}>
              <p className="font-bold m-0 mb-1">Claude's notes not on a changed line</p>
              <p className="m-0 mb-2 text-sm">The desktop helper's diff doesn't place these; ask Claude to record the review again if they matter.</p>
              {offChange.map(({ note: n, why }, k) => (
                <div key={`${n.path}-${n.line}-${k}`}>
                  <p data-testid="review-note-off-why" className="m-0 text-xs font-mono break-all">{why}</p>
                  <Note note={n} inCode={false} />
                </div>
              ))}
            </section>
          )}
        </>
        : !superseded && (
          <div data-testid="review-waiting" role="status" className={PANEL}>
            <p className="font-bold m-0">{WAITING_DIFF}</p>
            <p className="m-0 text-sm">It sends the code at commit {shortHash(cr.commit_full)} once it is running. Reload this page then; "I reviewed this code" stays off until the code is here.</p>
          </div>
        )}

      {!notReady && !superseded && (
        <p data-testid="run-desktop" data-answer={desktop?.answer ?? 'checking'} className="mb-4 text-sm text-dark break-words">
          {desktopLine(desktop, rechecked, { fix: ready || !desktop })}
        </p>
      )}
      {note && <p data-testid="run-note" role="alert" className="mb-4 text-dark break-words">{note}</p>}

      {lines.map((l, i) => <div key={i} className="mb-2"><ResultLine line={l} sim={sim} linkId={linkId} /></div>)}

      {!superseded && !done && (
        <>
          {notReady && (
            <section data-testid="run-desktop-not-ready" aria-labelledby="review-not-ready-heading" className={NOT_READY_BOX}>
              <h2 id="review-not-ready-heading" className="text-lg font-bold mb-1">Desktop not ready</h2>
              <p data-testid="run-desktop" role="status" data-answer={desktop.answer} className="m-0 mb-3 break-words">{notReadyReason(desktop, rechecked)}</p>
              <button data-testid="run-check-again" className={BUTTON} disabled={busy} onClick={checkAgain}>Check again</button>
            </section>
          )}
          <label htmlFor="review-text" className="block text-sm text-dark mb-1">{TEXT_LABEL}</label>
          <textarea id="review-text" data-testid="review-text" className={`${REASON_INPUT} mb-3`} rows={3} maxLength={REVIEW_TEXT_MAX}
            value={text} disabled={busy} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-col sm:flex-row gap-3 mb-3">
            <button data-testid="review-ask" className={SECOND_BUTTON} disabled={busy || !hasText} onClick={question}>Ask a question</button>
            <button data-testid="review-changes" className={SECOND_BUTTON} disabled={busy || !hasText} onClick={changes}>Not approved. Changes required.</button>
          </div>
          {canReview && (
            <>
              <button data-testid="review-reviewed" data-action className={BUTTON} disabled={busy || !allAcked} onClick={reviewed}>I reviewed this code</button>
              {!allAcked && <p data-testid="review-reviewed-why" className="text-sm text-dark mt-1">Acknowledge every "For you" finding first.</p>}
            </>
          )}
        </>
      )}
      {done && (
        <div data-testid="review-done" role="status" tabIndex={-1} ref={doneRef} className={PANEL}>
          <p className="font-medium m-0">{done === 'reviewed' ? 'Reviewed.' : 'Not approved. Changes required.'}{sim ? ' Simulated: nothing was sent.' : ''}</p>
        </div>
      )}
    </RunShell>
  );
}
