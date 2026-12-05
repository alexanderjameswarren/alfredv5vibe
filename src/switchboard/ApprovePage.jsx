import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { supabase, supabaseUrl, supabaseAnonKey } from '../supabaseClient';
import CopyButton from '../shared/CopyButton';
import { localTime, shortHash, shortStamp } from './format';
import {
  BANNER_LINE, BUTTON, PRODUCTION_BANNER, RED_BANNER, REASON_INPUT, RunShell, SANDBOX_BANNER, SECOND_BUTTON,
} from './runs/look';

// sb3_pages-h6v C1 (s19): the look comes from runs/look.js and the "Approve" heading is gone; nothing else changed.
// The formatters moved to format.js and are re-exported here, so callers are unchanged.
export { localTime, shortHash, shortStamp };

// Where a Switchboard approval link lands (spec §8.1). The runner decides everything;
// this page shows the SQL, runs the dry run by itself, then offers Approve and Don't run. Only a finished
// action (a real run, a test, or Don't run) puts its id on the page, as data-switchboard-run-id; the extension
// reads that and data-switchboard-project, posts the result to the chat and closes this tab. Where it can't,
// the line is here to copy. data-switchboard-running, with the link's kind, is there only while a run is under
// way (approved, or a test, which runs on open), so the panel can say so.
// A git action (preview.kind 'git', spec §11.3) has no dry run: the page says what will run, Approve hands it to the
// desktop helper, and the action id is the run mark, since the helper opens its run only when it picks the action up.
// An sb setup (kind 'sb_setup', §11.5) is shown the same way, with its answers and the files the click writes,
// and so is a sandbox check (kind 'sf_check', §11.4, s86pa), whose lines are "sf <id>".

/** The plain sentence for a refusal that ends this link, or null if the page can carry on. */
export function linkEnded(status, error) {
  const e = String(error ?? '');
  if (status === 401) return "This account isn't allowed to approve this, or the sign-in has expired. Nothing ran.";
  if (/no such link/i.test(e)) return "This link doesn't exist. Nothing ran. Ask Claude for a new one.";
  if (/already been used/i.test(e)) return 'This link has already been used. It works once. Ask Claude for the result.';
  if (/has expired/i.test(e)) return 'This link has expired. Links last 30 minutes. Nothing ran. Ask Claude for a new one.';
  if (/does not match/i.test(e)) return 'The SQL does not match what this link approved. Nothing ran. Ask Claude to review it again.';
  return null;
}

/** What a git action will do, in plain words, one line each (spec §11.3). */
export function gitLines(payload, projectCode) {
  const p = payload ?? {};
  const lines = [];
  if (p.command === 'gitpush') {
    // A finish by link closes the worktree's VS Code window first (spec §10a; built by switchboard repo s13).
    lines.push(p.mode === 'finish'
      ? `Closes the ${projectCode} VS Code window, then finishes: runs gitpush finish for ${projectCode}.`
      : `Runs gitpush ${p.mode ?? '(no mode)'} for ${projectCode}.`);
    if (p.mode === 'checkpoint') {
      lines.push(p.all ? 'Commits every uncommitted path, merges it into main and pushes.'
        : `Commits these paths, merges them into main and pushes: ${(p.paths ?? []).join(', ')}.`);
      lines.push(p.db === 'keep' ? 'Keeps the database claims.' : 'Releases the database claims.');
    } else if (p.mode === 'finish') {
      lines.push(p.finish === 'project-done'
        ? 'Finishes the whole project: merges into main, pushes, removes the worktree and moves the spec and progress to docs/history/.'
        : 'Finishes this phase only: merges into main, pushes and removes the worktree. The docs stay in docs/.');
    } else if (p.mode === 'push') {
      lines.push('Commits main and pushes it.');
    }
  } else if (p.command === 'gitcom') {
    lines.push(`Runs gitcom for ${projectCode}: commits its claimed files.`);
    if (p.include_unclaimed === 'all') lines.push('Also commits every unclaimed change.');
  } else if (p.command === 'gitsync') {
    lines.push(`Runs gitsync for ${projectCode}: merges main into its worktree.`);
  } else if (p.command === 'gitnewtree') {
    lines.push(`Runs gitnewtree for ${projectCode}: creates its worktree from origin/main.`);
    lines.push(p.repo ? `In the repo ${p.repo}.` : 'In the repo its project code already names.');
    lines.push(p.install === false ? 'Skips npm install.' : 'Runs npm install.');
  } else {
    lines.push(`Runs ${p.command ?? 'an unknown command'} for ${projectCode}.`);
  }
  if (p.message) lines.push(`Commit message: ${p.message}`);
  if (p.command === 'gitpush' && p.include_unclaimed === 'all') lines.push('Also commits every unclaimed change.');
  return lines;
}

const onOff = (b) => (b ? 'yes' : 'no');

/** An sb setup's answers in plain words, one line each (spec §11.5). */
export function sbLines(payload) {
  const p = payload ?? {};
  const lines = [`Runs sb ${p.command ?? '(no command)'} for client ${p.client ?? '(none)'}.`];
  if (p.repo) lines.push(`Clones ${p.repo} into the client's folder.`);
  if (p.adopt) lines.push(`Adopts the existing checkout ${p.adopt} as it is.`);
  if (p.from_sandbox) lines.push(`Retrieves the code from sandbox ${p.from_sandbox} into ${p.folder ?? '(no folder)'}, which must be empty.`);
  if (p.project) lines.push(`Project: ${p.project}`);
  if (p.name) lines.push(`Panel name: ${p.name}`);
  if (p.sandboxes !== undefined) lines.push(`Sandboxes that may run: ${p.sandboxes === 'all' ? 'all' : (p.sandboxes ?? []).join(', ')}`);
  if (p.integration_ok !== undefined) lines.push(`Client allows an integration user: ${onOff(p.integration_ok)}`);
  for (const o of p.orgs ?? []) {
    const parts = [`type ${o.type}`, `level ${o.level}`, o.login && `login ${o.login}`,
      o.cli_deploy !== undefined && `CLI may deploy: ${onOff(o.cli_deploy)}`, o.shared !== undefined && `shared: ${onOff(o.shared)}`];
    lines.push(`Org ${o.alias}: ${parts.filter(Boolean).join(', ')}.`);
  }
  lines.push('Client data may reach Claude: no. That flag is set only in the terminal.');
  return lines;
}

/** A sandbox check in plain words, one line each (spec §11.4, by link since s86pa). */
export function sfLines(payload) {
  const p = payload ?? {};
  return [
    `Runs sf ${p.check ?? '(no check)'}${p.metadata_type ? ` ${p.metadata_type}` : ''} on sandbox ${p.alias ?? '(no alias)'}, read only.`,
    'The helper first proves it is a sandbox listed in orgs.json; production is refused.',
    'Nothing is written.',
  ];
}

/** s89e: production with level data, which the page and the result both mark PRODUCTION FULL DATA (spec §10). */
export function isProductionFullData(payload) {
  // 265 (O47): a read of several queries, when any query is level data on production. One banner either way.
  if (Array.isArray(payload?.queries)) return payload.production === true && payload.queries.some((q) => q?.level === 'data');
  return payload?.production === true && payload?.level === 'data';
}

/** 265 (O47): a read of several queries; a single read's page is unchanged. */
export const isSfReadQueries = (payload) => Array.isArray(payload?.queries);

const plain = (v) => JSON.stringify(v);
const LIKE_WORDS = { starts: 'starts with', contains: 'contains', ends: 'ends with' };

/** One filter condition in words: "Status__c = \"Failed\"", "Stage in (\"A\", \"B\")", "Name starts with \"TEST\"". */
function conditionWords(c) {
  const f = c?.field ?? '?';
  if (c?.op === 'in' || c?.op === 'not in') return `${f} ${c.op} (${(Array.isArray(c.value) ? c.value : []).map(plain).join(', ')})`;
  if (c?.op === 'like') {
    const [k, text] = Object.entries(c.value ?? {})[0] ?? [];
    return `${f} ${LIKE_WORDS[k] ?? k} ${plain(text)}`;
  }
  return `${f} ${c?.op} ${plain(c?.value)}`;
}

/** A query's filters in words, joined with "and", "or" and "not"; a nested all or any is bracketed. */
export function filterWords(filters, top = true) {
  if (Array.isArray(filters)) return filters.map((c) => conditionWords(c)).join(' and ');
  if (filters && typeof filters === 'object') {
    if ('not' in filters) return `not ${filterWords(filters.not, false)}`;
    for (const [key, sep] of [['all', ' and '], ['any', ' or ']]) {
      if (key in filters) {
        const inner = (Array.isArray(filters[key]) ? filters[key] : []).map((n) => filterWords(n, false)).join(sep);
        return top ? inner : `(${inner})`;
      }
    }
    return conditionWords(filters);
  }
  return '';
}

/** A count's group_by in words: "Status__c, CreatedDate by month". */
export const groupWords = (groupBy) => (Array.isArray(groupBy) ? groupBy : [])
  .map((g) => (typeof g === 'string' ? g : `${g?.field} by ${g?.by}`)).join(', ');

/** One query of several in plain words: its level and object, what it asks, and its filters. */
export function sfQueryLines(q) {
  const lines = [];
  const object = Array.isArray(q?.objects) ? `${q.objects.length} objects: ${q.objects.join(', ')}` : q?.object ?? '(none)';
  if (q?.level === 'objects') lines.push("Level objects: the org's object list.");
  else if (q?.level === 'metadata') lines.push(`Level metadata, ${object}: the describe, no records.`);
  else {
    const what = q?.count === true ? (Array.isArray(q.group_by) ? `count by ${groupWords(q.group_by)}` : 'count')
      : `${(Array.isArray(q?.fields) ? q.fields : []).join(', ')}, up to ${q?.limit ?? '?'} rows`;
    lines.push(`Level ${q?.level ?? '(none)'}, ${object}: ${what}.`);
    lines.push(q?.filters === undefined ? 'Filters: none.' : `Filters: ${filterWords(q.filters)}.`);
  }
  return lines;
}

/** Several queries under one click: each numbered with its label, then what the helper checks and where the answer goes. */
function SfReadQueries({ payload }) {
  const queries = payload.queries;
  return (
    <div data-testid="approve-sf-read-queries" className="mb-4 p-4 bg-primary-bg rounded-lg border border-primary-light text-sm text-dark break-words">
      <p className="mb-2">{queries.length} {queries.length === 1 ? 'query' : 'queries'}, read only: GET requests, nothing written.</p>
      <ol className="list-decimal pl-6 mb-3">
        {queries.map((q, i) => (
          <li key={i} data-testid={`approve-sf-query-${i + 1}`} className="mb-2">
            <span className="font-bold">{q?.label}</span>
            {sfQueryLines(q).map((l) => <span key={l} className="block">{l}</span>)}
          </li>
        ))}
      </ol>
      <ul className="list-disc pl-6">
        <li>The helper first checks the org's Id and IsSandbox, and its access level, against orgs.json.</li>
        <li>The answers go to Alfred for at most 10 minutes, for Claude to take once, all together, and summarise.</li>
      </ul>
    </div>
  );
}

/** A Salesforce read in plain words, one line each (spec §10): org, production or sandbox, level, object, what it asks. */
export function sfReadLines(payload) {
  const p = payload ?? {};
  const lines = [
    `Reads ${p.production === true ? 'PRODUCTION' : 'sandbox'} org ${p.alias ?? '(no alias)'}, read only: GET requests, nothing written.`,
    `Level: ${p.level ?? '(none)'}.`,
  ];
  if (p.level === 'objects') lines.push("The org's object list.");
  // dataops_alfred-d4x: a metadata read of several objects, in one link.
  else if (Array.isArray(p.objects)) lines.push(`Objects (${p.objects.length}): ${p.objects.join(', ')}.`);
  else lines.push(`Object: ${p.object ?? '(none)'}.`);
  if (p.level === 'metadata') lines.push("The object's describe: its fields and types, no records.");
  if (p.count === true) lines.push('A count only: no rows.');
  else if (Array.isArray(p.fields)) {
    lines.push(`Fields: ${p.fields.join(', ')}.`);
    lines.push(`Limit: up to ${p.limit ?? '?'} rows.`);
  }
  if (p.level === 'ids' || p.level === 'data') {
    const filters = Array.isArray(p.filters) ? p.filters : [];
    if (!filters.length) lines.push('Filters: none.');
    filters.forEach((f, i) => lines.push(`Filter ${i + 1}: ${f?.field} ${f?.op} ${JSON.stringify(f?.value)}`));
  }
  lines.push("The helper first checks the org's Id and IsSandbox, and its access level, against orgs.json.");
  lines.push('The answer goes to Alfred for at most 10 minutes, for Claude to take once and summarise.');
  return lines;
}

// ---------------------------------------------------------------------------
// 7b.1 C3: the sf_dataop and sf_datawrite pages are removed. A link of either kind that still arrives shows only
// RETIRED_SENTENCE, and nothing can be approved from it.
// ---------------------------------------------------------------------------

export const RETIRED_KINDS = ['sf_dataop', 'sf_datawrite'];
export const RETIRED_SENTENCE = 'This kind of run is retired; ask Claude to queue it as a run page.';

// ---------------------------------------------------------------------------
// dataop_link-k7d A1: production exports or counts (kind sf_dataquery), docs/technical-spec-dataop_link-k7d.md part 6.
// Every query is shown whole, in payload order, as text: the helper checks each hash against the run folder before
// anything runs, so the page shows exactly what will run. Orange is the PRODUCTION warning.
// ---------------------------------------------------------------------------

export const DATAQUERY_EXPORT_STEPS = ['manifest', 'before', 'undo'];

/** 'exports' or 'counts', from the first query's step (the database refuses a link that mixes them). */
export function dataqueryMode(payload) {
  const first = Array.isArray(payload?.queries) ? payload.queries[0] : null;
  return DATAQUERY_EXPORT_STEPS.includes(first?.step) ? 'exports' : 'counts';
}

/**
 * dataquery_fixes-v3n: 'sandbox' or 'production' from the payload's org_type, or null for a link from before it
 * (shown as production, the louder side, with "org type not recorded").
 */
export function dataqueryOrgType(payload) {
  const t = payload?.org_type;
  return t === 'sandbox' || t === 'production' ? t : null;
}

/** A sha256 as the page shows it first: its first 12 characters. */

function Hash({ value, testId }) {
  return (
    <details data-testid={testId} className="min-w-0">
      <summary className="cursor-pointer font-mono" title={value}>{shortHash(value)}…</summary>
      <span className="block font-mono text-xs break-all">{value}</span>
    </details>
  );
}

function DataqueryRun({ payload }) {
  const p = payload ?? {};
  const queries = Array.isArray(p.queries) ? p.queries : [];
  const mode = dataqueryMode(p);
  const n = queries.length;
  return (
    <div data-testid="approve-dataquery" data-dataquery-mode={mode} className="mb-4 min-w-0">
      <p data-testid="approve-dataquery-mode" className="text-2xl font-bold text-dark mb-3 break-words">
        {mode === 'exports'
          ? `Exports ${n} ${n === 1 ? 'query' : 'queries'} to files on your computer`
          : `Counts ${n} ${n === 1 ? 'query' : 'queries'}`}
      </p>
      <dl className="mb-4 p-4 bg-primary-bg rounded-lg border border-primary-light text-sm text-dark grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
        <dt className="font-medium">Org</dt><dd data-testid="approve-dataquery-alias" className="font-mono break-all">{p.alias}</dd>
        <dt className="font-medium">Repo</dt><dd data-testid="approve-dataquery-repo" className="font-mono text-xs break-all">{p.repo}</dd>
        <dt className="font-medium">Run folder</dt><dd data-testid="approve-dataquery-run" className="font-mono text-xs break-all">{p.run}</dd>
        <dt className="font-medium">Run tag</dt><dd data-testid="approve-dataquery-run-tag" className="font-mono break-all">{p.run_tag}</dd>
        {p.request_sha256 && (
          <>
            <dt className="font-medium">Request</dt>
            <dd className="min-w-0"><Hash value={p.request_sha256} testId="approve-dataquery-request" /></dd>
          </>
        )}
      </dl>
      <ol data-testid="approve-dataquery-queries" className="mb-4 space-y-4 list-none p-0">
        {queries.map((q, i) => (
          <li key={i} data-testid="approve-dataquery-query" data-step={q.step}
            className="min-w-0 p-4 bg-primary-bg rounded-lg border border-primary-light text-sm text-dark">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-2">
              <span className="font-bold">{i + 1}.</span>
              <span data-testid="approve-dataquery-step" className="px-2 py-0.5 rounded bg-orange-100 text-black font-mono">{q.step}</span>
              <span data-testid="approve-dataquery-source" className="break-all">
                {q.file !== undefined ? <>File <span className="font-mono">{q.file}</span></> : <>Rule <span className="font-medium">{q.label}</span></>}
              </span>
            </div>
            <div className="mb-2 flex flex-wrap items-baseline gap-x-2"><span>SHA-256</span><Hash value={q.sha256} testId="approve-dataquery-sha" /></div>
            <pre data-testid="approve-dataquery-soql"
              className="m-0 p-3 bg-white rounded border border-border font-mono text-xs text-dark whitespace-pre-wrap break-words max-w-full">{q.soql}</pre>
          </li>
        ))}
      </ol>
      <p data-testid="approve-dataquery-returns" className="text-sm text-dark mb-4 break-words">
        Comes back to Alfred: one count per query ({mode === 'exports' ? 'the rows exported' : 'the COUNT()'}) and a pass or
        fail. No rows, Ids or field values reach Alfred; {mode === 'exports' ? 'the exported files stay' : 'everything else stays'} in
        the run folder on your computer.
      </p>
    </div>
  );
}

/** The config files the click writes. */
export function sbFiles(payload) {
  if (payload?.command === 'org add') return ['orgs.json'];
  return ['repos.json', 'orgs.json', ...(payload?.project ? ['projects.json'] : []), "the repo's .git/info/exclude"];
}

async function callRunner(route, body) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${supabaseUrl}/functions/v1/switchboard-runner/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: supabaseAnonKey, Authorization: `Bearer ${session?.access_token}` },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

/**
 * s86ag (Alex, 2026-11-10): the red bar means "this page waits for your Approve click"; no bar means it runs by itself
 * and closes. Decided from the page's own behaviour, not stakes: only a sql test (preview.test) runs on open, and
 * every other loaded preview waits for Approve. Never green, and never from the url.
 */
export function runsByItself(preview) {
  return !!preview && (!preview.kind || preview.kind === 'sql') && preview.test === true;
}
export function needsApprovalHeader(preview) {
  return !!preview && !runsByItself(preview);
}

// Never a simulation: today's pages are always real, so RunShell draws no SIMULATION strip on them.
const REAL = { kind: 'real' };

/**
 * C1: the run pages' frame (look.js RunShell), with no "Approve" heading on any page. s19c: the red bar shows only
 * while an Approve is still on offer: the page's kind needs one (needsApprovalHeader) and `offered` says the button
 * is there, so it goes after Approve, after Don't run, and on sql when its counts differ or the dry run failed.
 * s22: on sql the bar also shows while the dry run is pending (`checking`), with "checking the SQL first…".
 */
function Shell({ children, preview, offered = false, checking = false }) {
  return (
    <RunShell source={REAL} approvable={(offered || checking) && needsApprovalHeader(preview)} approvalNote={checking ? 'checking the SQL first…' : null}>
      {children}
    </RunShell>
  );
}

/** One line per counted statement: its rows, and what was expected when that's a number. */
function countLine({ statement, action, count, expected }) {
  const rows = `${count} ${count === 1 ? 'row' : 'rows'}`;
  return `Statement ${statement}: ${action}: ${rows}${typeof expected === 'number' ? `, expected ${expected}` : ''}`;
}

function RunResult({ title, summary, conformance, runId, counts, marks }) {
  return (
    <div className="mb-4 p-4 bg-primary-bg rounded-lg border border-primary-light text-sm" {...(runId ? { 'data-switchboard-run-id': runId } : {})} {...marks}>
      <p className="font-medium text-dark mb-1">{title}</p>
      <p className="text-dark break-words">{summary}</p>
      {counts?.length > 0 && (
        <ul className="text-dark mt-2 break-words">
          {counts.map((c) => <li key={c.statement} className={c.differs ? 'font-bold' : undefined}>{countLine(c)}</li>)}
        </ul>
      )}
      {conformance && <p className="text-dark mt-2 break-words">{conformance}</p>}
      {runId && <p className="text-dark mt-2 font-mono break-all">Run {runId}</p>}
    </div>
  );
}

/** Beside any error or mismatch: the ids and what went wrong, for pasting to Claude. */
function CopyDetails({ actionId, dryRunId, error, counts }) {
  const text = () => [
    actionId && `Action: ${actionId}`,
    dryRunId && `Dry run: ${dryRunId}`,
    error && `Problem: ${error}`,
    ...(counts ?? []).map(countLine),
  ].filter(Boolean).join('\n');
  return (
    <div className="mb-4">
      <CopyButton size="large" label="Copy details" getText={text} className={`${SECOND_BUTTON} inline-flex items-center justify-center gap-2`} />
    </div>
  );
}

/**
 * The line for the chat, for wherever the extension can't post it. Where it can, this tab closes first.
 * The extension fills the hidden status and shows Try again; it adds no markup or styling of its own.
 */
function ResultLine({ line }) {
  return (
    <div>
      <p className="text-dark mb-2">Paste this into the Claude chat, then close this tab.</p>
      <div className="flex items-center gap-2">
        <code className="font-mono text-dark break-all">{line}</code>
        <CopyButton getText={() => line} title="Copy this line for the chat" />
      </div>
      <div data-switchboard-status="" hidden className="mt-4">
        <p data-switchboard-status-text="" className="text-dark mb-3 break-words" />
        <button type="button" data-switchboard-retry="" className={SECOND_BUTTON}>Try again</button>
      </div>
    </div>
  );
}

const realSession = () => supabase.auth.getSession();

/**
 * `runner` and `session` exist only for the dev fixture (ApproveFixture.jsx, dataops_alfred-d4x s6b), which passes
 * local fakes. In use both are left out, so the page calls the real runner with the real session.
 */
export default function ApprovePage({ runner = callRunner, session = realSession } = {}) {
  const { token } = useParams();
  const linkKind = new URLSearchParams(useLocation().search).get('kind');
  const kind = ['sql', 'git', 'deploy'].includes(linkKind) ? linkKind : 'sql';
  const [approving, setApproving] = useState(false);
  const [signedIn, setSignedIn] = useState(null);
  const [preview, setPreview] = useState(null);
  const [ended, setEnded] = useState(null);
  const [note, setNote] = useState(null);
  const [dry, setDry] = useState(null);
  const [real, setReal] = useState(null);
  const [cancelled, setCancelled] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const dryStarted = useRef(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data: { session: current } } = await session();
      if (!live) return;
      setSignedIn(Boolean(current));
      if (!current) return;
      try {
        const { status, body } = await runner('preview', { token });
        if (!live) return;
        if (body.ok) setPreview(body);
        else setEnded(linkEnded(status, body.error) ?? String(body.error));
      } catch {
        if (live) setEnded("Couldn't reach the runner. Nothing ran. Reload to try again.");
      }
    })();
    return () => { live = false; };
  }, [token, runner, session]);

  function refusal({ status, body }) {
    const over = linkEnded(status, body.error);
    if (over) setEnded(over);
    else setNote([body.error, ...(body.reasons ?? [])].filter(Boolean).join(' '));
  }

  async function runDry() {
    setBusy(true);
    setNote(null);
    setDry(null);
    try {
      const out = await runner('dry-run', { token });
      if (out.body.run_id) setDry(out.body);
      else refusal(out);
    } catch {
      setNote("Couldn't reach the runner. A dry run changes nothing, so it's safe to try again.");
    }
    setBusy(false);
  }

  // Git has no dry run: the page shows what will run and offers Approve straight away. The runner's kind decides;
  // the address's kind is for display only.
  const isSb = preview?.kind === 'sb_setup';
  const isSf = preview?.kind === 'sf_check';
  const isSfRead = preview?.kind === 'sf_read';
  const isDataquery = preview?.kind === 'sf_dataquery';
  const isGit = preview?.kind === 'git' || isSb || isSf || isSfRead || isDataquery;
  // 7b.1 C3: an sf_dataop or sf_datawrite link gets the refusal only: no dry run, no Approve.
  const isRetired = RETIRED_KINDS.includes(preview?.kind);

  useEffect(() => {
    if (!preview || dryStarted.current || isGit || isRetired) return;
    dryStarted.current = true;
    runDry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview]);

  async function runReal() {
    setBusy(true);
    setApproving(true);
    setNote(null);
    try {
      const out = await runner('approve', { token, fingerprint: preview.fingerprint });
      if (out.body.run_id || (isGit && out.body.sent)) setReal(out.body);
      else refusal(out);
    } catch {
      setEnded('The connection was lost after Approve, so this may have run. Ask Claude to check before doing anything else.');
    }
    setApproving(false);
    setBusy(false);
  }

  async function dontRun() {
    setBusy(true);
    setNote(null);
    try {
      const out = await runner('cancel', { token, reason });
      if (out.body.cancelled) setCancelled(out.body);
      else refusal(out);
    } catch {
      setNote("Couldn't reach the runner, and it may not have heard this. Nothing ran. Try again.");
    }
    setBusy(false);
  }

  const details = { actionId: preview?.action_id, dryRunId: dry?.run_id };

  if (signedIn === null) return <Shell><p className="text-muted">Loading…</p></Shell>;

  if (!signedIn) {
    return (
      <Shell>
        <p className="text-dark mb-4">Sign in to Alfred to see what this link would run. Nothing has run.</p>
        <button
          className={BUTTON}
          onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href } })}
        >
          Sign in with Google
        </button>
      </Shell>
    );
  }

  if (ended) {
    return (
      <Shell>
        <p className="text-dark mb-4">{ended}</p>
        <CopyDetails {...details} error={ended} />
      </Shell>
    );
  }
  if (!preview) return <Shell><p className="text-muted">Loading…</p></Shell>;

  if (isRetired) {
    return (
      <Shell>
        <p data-testid="approve-retired" className="text-dark mb-4">{RETIRED_SENTENCE}</p>
      </Shell>
    );
  }

  if (isGit) {
    // The action id is the chat's handle: the helper's run row only exists once it picks the action up.
    const id = preview.action_id;
    // An sf_read's line is sf <id>, like a check's; an sf_dataquery's is dataquery <id> (the helper's LINE_WORD).
    const word = isSb ? 'sb' : isSf || isSfRead ? 'sf' : isDataquery ? 'dataquery' : 'git';
    const lines = isDataquery ? [] : isSb ? sbLines(preview.payload) : isSf ? sfLines(preview.payload)
      : isSfRead ? sfReadLines(preview.payload) : gitLines(preview.payload, preview.project_code);
    return (
      <Shell preview={preview} offered={!real && !cancelled}>
        {approving && <span hidden data-switchboard-running={preview.kind} />}
        {/* dataquery_fixes-v3n: orange PRODUCTION, or a sky-blue SANDBOX that never says production; no org_type is production. */}
        {isDataquery && dataqueryOrgType(preview.payload) === 'sandbox' && (
          <div data-testid="approve-sandbox-read" role="alert"
            className={SANDBOX_BANNER}>
            Sandbox, read only
            <span data-testid="approve-sandbox-read-mode" className={BANNER_LINE}>
              {dataqueryMode(preview.payload) === 'exports' ? 'Bulk exports' : 'Counts'}
            </span>
          </div>
        )}
        {isDataquery && dataqueryOrgType(preview.payload) !== 'sandbox' && (
          <div data-testid="approve-production-read" role="alert"
            className={PRODUCTION_BANNER}>
            Production, read only
            <span data-testid="approve-production-read-mode" className={BANNER_LINE}>
              {dataqueryMode(preview.payload) === 'exports' ? 'Bulk exports' : 'Counts'}
            </span>
            {dataqueryOrgType(preview.payload) === null && (
              <span data-testid="approve-org-type-missing" className="block text-base sm:text-lg normal-case tracking-normal mt-1">
                Org type not recorded
              </span>
            )}
          </div>
        )}
        {/* 265 (O47): several queries show the org once, in its production or sandbox banner. */}
        {isSfRead && isSfReadQueries(preview.payload) && (
          <div data-testid="approve-sf-read-org" role="alert"
            className={preview.payload.production === true ? PRODUCTION_BANNER : SANDBOX_BANNER}>
            {preview.payload.production === true ? 'Production, read only' : 'Sandbox, read only'}
            <span className={BANNER_LINE}>Org {preview.payload.alias}</span>
          </div>
        )}
        {isSfRead && isProductionFullData(preview.payload) && (
          <div data-testid="approve-production-full-data" role="alert"
            className={RED_BANNER}>
            Production full data
          </div>
        )}
        <p className="font-bold text-dark mb-2 break-words">{preview.headline}</p>
        {preview.kind === 'git' && typeof preview.payload?.then?.send === 'string' && (
          <p data-testid="approve-chain" className="text-dark mb-2 break-words">
            Then sends the prompt <span className="font-mono break-all">{preview.payload.then.send}</span> when you tap the tile.
          </p>
        )}
        {/* w3k s9: a Salesforce repo's Finish with no production deploy recorded; approving is Alex's word that none went out. */}
        {preview.kind === 'git' && preview.payload?.command === 'gitpush' && preview.payload?.mode === 'finish'
          && preview.payload?.no_prod_deploy === true && (
          <p data-testid="approve-no-prod-deploy" role="alert"
            className="mb-2 p-3 bg-red-700 text-white font-bold text-lg rounded-lg break-words">
            Approving confirms nothing from {preview.project_code} went to production.
          </p>
        )}
        <p className="text-sm text-dark">Project</p>
        <p className="font-mono text-dark mb-4 break-all" data-switchboard-project={preview.project_code} data-switchboard-kind={preview.kind}>{preview.project_code}</p>
        {isDataquery ? <DataqueryRun payload={preview.payload} />
          : isSfRead && isSfReadQueries(preview.payload) ? <SfReadQueries payload={preview.payload} /> : (
          <ul data-testid={`approve-${isSfRead ? 'sf-read' : word}`} className="mb-4 p-4 bg-primary-bg rounded-lg border border-primary-light text-sm text-dark break-words list-disc pl-8">
            {lines.map((l) => <li key={l}>{l}</li>)}
          </ul>
        )}
        {isSb && !real && !cancelled && (
          <div data-testid="approve-sb-writes" className="mb-4 text-sm text-dark break-words">
            {preview.payload?.from_sandbox && (
              <p data-testid="approve-sb-folder" className="mb-1">
                Writes the code into <span className="font-mono break-all">{preview.payload.folder ?? '(no folder)'}</span>. The folder must be empty.
              </p>
            )}
            <p className="mb-1">Approving writes: {sbFiles(preview.payload).join(', ')}.</p>
            <p>A Salesforce login may open in the browser on your desktop; log in there. Approving is your yes to each write.</p>
          </div>
        )}

        {note && (
          <>
            <p className="mb-4 text-sm text-dark break-words">{note}</p>
            <CopyDetails actionId={id} error={note} />
          </>
        )}

        {cancelled ? (
          <>
            <RunResult title="Not run" summary={cancelled.reason || 'No reason given.'} runId={id}
              marks={{ 'data-switchboard-cancelled': '', 'data-switchboard-reason': cancelled.reason }} />
            <ResultLine line={`${word} ${id} cancelled${cancelled.reason ? `: ${cancelled.reason}` : ''}`} />
          </>
        ) : real ? (
          <>
            <RunResult title="Sent to the desktop helper"
              summary={isDataquery
                ? 'It must pick it up within 15 minutes, or it fails unrun. It checks every query\'s hash against the run folder first. Only the counts and a pass or fail come back to the chat.'
                : 'It runs in a terminal window on your computer. The result comes back to the chat when it finishes.'}
              runId={id} />
            <ResultLine line={`${word} ${id}`} />
          </>
        ) : (
          <>
            <p className="mb-4 text-sm text-dark">
              {isDataquery
                ? 'A production read has no dry run. Approve runs these queries once, on your computer, against the live org. Nothing here writes.'
                : `${isSb ? 'An sb setup' : isSf ? 'An sf check' : isSfRead ? 'An sf read' : 'Git'} has no dry run. Approve runs this once, on your computer.`}
            </p>
            <div className="mb-4">
              <label htmlFor="dont-run-reason" className="block text-sm text-dark mb-1">Reason for not running (optional)</label>
              <input id="dont-run-reason" type="text" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)}
                className={REASON_INPUT} />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <button className={BUTTON} disabled={busy} onClick={runReal}>Approve and run</button>
              <button className={SECOND_BUTTON} disabled={busy} onClick={dontRun}>Don't run</button>
            </div>
          </>
        )}
      </Shell>
    );
  }

  const mismatch = Boolean(dry?.mismatch);
  const dryTitle = dry?.test
    ? (dry.ok ? 'Test run, undone' : 'The test failed, undone')
    : mismatch ? 'Counts differ from what was expected, rolled back'
    : dry?.ok ? 'Dry run, rolled back' : 'The dry run failed, rolled back';
  const dryProblem = mismatch ? 'counts differ from what was expected' : dry?.summary;
  const running = approving || (preview.test && busy && !dry);
  // s19c: Approve is on offer only once a clean dry run is in (not when its counts differ or it failed), and until
  // Approve or Don't run.
  const offered = Boolean(dry?.ok) && !mismatch && !real && !cancelled;
  // s22: from the page's load until the dry run answers (or is refused, which sets a note), the bar shows with its
  // "checking" note and Approve is shown disabled, so the page never looks like one that closes by itself. A refusal
  // with no words sets an empty note, which still ends checking (note is null only until something answers).
  const checking = !dry && !real && !cancelled && note === null;

  return (
    <Shell preview={preview} offered={offered} checking={checking}>
      {running && <span hidden data-switchboard-running={kind} />}
      <p className="font-bold text-dark mb-2 break-words">{preview.headline}</p>
      <p className="text-sm text-dark">Project</p>
      <p className="font-mono text-dark mb-4 break-all" data-switchboard-project={preview.project_code} data-switchboard-kind={kind}>{preview.project_code}</p>
      {preview.description && <p data-testid="approve-description" className="text-dark mb-4 break-words">{preview.description}</p>}
      <pre data-testid="approve-sql" className="mb-4 p-4 bg-primary-bg rounded-lg border border-primary-light text-sm text-dark whitespace-pre-wrap break-words">
        {preview.sql}
      </pre>

      {note && (
        <>
          <p className="mb-4 text-sm text-dark break-words">{note}</p>
          <CopyDetails {...details} error={note} />
        </>
      )}

      {cancelled ? (
        <>
          <RunResult
            title="Not run"
            summary={cancelled.reason || 'No reason given.'}
            runId={cancelled.run_id}
            marks={{ 'data-switchboard-cancelled': '', 'data-switchboard-reason': cancelled.reason }}
          />
          <ResultLine line={`sql ${cancelled.run_id} cancelled${cancelled.reason ? `: ${cancelled.reason}` : ''}`} />
        </>
      ) : real ? (
        <>
          <RunResult
            title={real.ok ? 'Ran for real' : 'The real run failed'}
            summary={real.summary}
            conformance={real.conformance}
            runId={real.run_id}
            counts={real.counts}
          />
          {(!real.ok || real.mismatch) && (
            <CopyDetails {...details} error={real.mismatch ? 'the real run committed, and its counts differ from what was expected' : real.summary} counts={real.counts} />
          )}
          <ResultLine line={`sql ${real.run_id}`} />
        </>
      ) : dry?.test ? (
        <>
          <RunResult title={dryTitle} summary={dry.summary} runId={dry.run_id} counts={dry.counts} />
          {!dry.ok && <CopyDetails {...details} error={dry.summary} counts={dry.counts} />}
          <ResultLine line={`sql ${dry.run_id}`} />
        </>
      ) : (
        <>
          {dry && <RunResult title={dryTitle} summary={dry.summary} counts={dry.counts} />}
          {dry && !dry.ok && <CopyDetails {...details} error={dryProblem} counts={dry.counts} />}
          {busy && !dry && <p className="mb-4 text-dark">{preview.test ? 'Running the test…' : 'Running the dry run…'}</p>}
          {dry && (
            <div className="mb-4">
              <label htmlFor="dont-run-reason" className="block text-sm text-dark mb-1">Reason for not running (optional)</label>
              <input
                id="dont-run-reason"
                type="text"
                maxLength={200}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={REASON_INPUT}
              />
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-3">
            {checking && !preview.test ? (
              <button className={BUTTON} disabled onClick={runReal}>Approve and run for real</button>
            ) : busy && !dry ? null : dry?.ok || mismatch ? (
              <>
                <button className={BUTTON} disabled={busy || mismatch} onClick={runReal}>Approve and run for real</button>
                <button className={SECOND_BUTTON} disabled={busy} onClick={runDry}>Run the dry run again</button>
              </>
            ) : (
              <button className={BUTTON} disabled={busy} onClick={runDry}>{preview.test ? 'Run the test' : 'Dry run'}</button>
            )}
            {dry && <button className={SECOND_BUTTON} disabled={busy} onClick={dontRun}>Don't run</button>}
          </div>
        </>
      )}
    </Shell>
  );
}
