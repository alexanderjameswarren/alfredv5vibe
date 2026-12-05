// sb3_pages-h6v A6, 7b.1 s9 (contract section 11): the code review page's diffs. The desktop helper sends each file's
// patch (git diff -U10 at the reviewed commit, no colour); this file parses it into numbered rows and hunks that
// CodeReviewPage draws itself. Pure functions only.

/** The statuses git reports and the helper sends. */
export const FILE_STATUSES = ['added', 'modified', 'deleted', 'renamed'];

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

/**
 * A unified diff's hunks: [{ rows, hiddenBefore }], each row { type: 'same' | 'add' | 'del', oldNo, newNo, text }.
 * The header lines before the first @@ (diff --git, index, ---, +++, rename from) are skipped, and so is
 * "\ No newline at end of file". hiddenBefore counts the unchanged lines between this hunk and the one before (or
 * the file's start). A patch with no hunks (a rename alone, a binary file) has none.
 */
export function parsePatch(patch) {
  const lines = String(patch ?? '').split('\n');
  // A final newline doesn't make an empty last line.
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  const out = [];
  let cur = null;
  let oldNo = 0;
  let newNo = 0;
  let nextOld = 1;
  let nextNew = 1;
  for (const line of lines) {
    const h = HUNK.exec(line);
    if (h) {
      const oldStart = Number(h[1]);
      const newStart = Number(h[3]);
      cur = { rows: [], hiddenBefore: Math.max(0, oldStart - nextOld, newStart - nextNew) };
      out.push(cur);
      // A side with no lines (an added or deleted file) starts at 0; its first line would be 1.
      oldNo = Math.max(oldStart, 1);
      newNo = Math.max(newStart, 1);
      continue;
    }
    if (!cur || line.startsWith('\\')) continue;
    const mark = line[0];
    const text = line.slice(1);
    if (mark === '+') cur.rows.push({ type: 'add', oldNo: null, newNo: newNo++, text });
    else if (mark === '-') cur.rows.push({ type: 'del', oldNo: oldNo++, newNo: null, text });
    // A context line is ' '; an editor may have stripped the space off an empty one.
    else if (mark === ' ' || line === '') cur.rows.push({ type: 'same', oldNo: oldNo++, newNo: newNo++, text });
    else continue;
    nextOld = oldNo;
    nextNew = newNo;
  }
  return out;
}

/** Every row of a file's patch, hunk after hunk. */
export function diffRows(file) {
  return parsePatch(file?.patch).flatMap((h) => h.rows);
}

/** The file's hunks, for drawing with the unchanged lines between them counted. */
export function hunks(file) {
  return parsePatch(file?.patch);
}

/** Which line number a note's line is: the old file's for a deleted file, the file at the commit's for the rest. */
const side = (file) => (file?.status === 'deleted' ? 'oldNo' : 'newNo');

/**
 * The lines a note may sit on. In a deleted file, every removed line (by its old number). Otherwise, added lines, and
 * for a removal the line at the commit just after it in its hunk (or just before, at a hunk's end), so a note can
 * explain a deletion.
 */
export function changedLines(file) {
  const set = new Set();
  if (file?.status === 'deleted') {
    diffRows(file).forEach((r) => { if (r.type === 'del') set.add(r.oldNo); });
    return set;
  }
  for (const { rows } of hunks(file)) {
    rows.forEach((row, i) => {
      if (row.type === 'add') set.add(row.newNo);
      if (row.type === 'del') {
        const next = rows.slice(i + 1).find((r) => r.newNo !== null);
        const prev = [...rows.slice(0, i)].reverse().find((r) => r.newNo !== null);
        if (next) set.add(next.newNo);
        else if (prev) set.add(prev.newNo);
      }
    });
  }
  return set;
}

/**
 * Where a note goes: the row index it sits directly above, the first row of the change it explains, so for a
 * replaced or deleted line it steps back over the removed rows just before its line. -1 when the line isn't drawn.
 */
export function noteAnchor(rows, note, file) {
  const key = side(file);
  let i = rows.findIndex((r) => r[key] === note?.line);
  if (i < 0) return -1;
  if (key === 'oldNo') return i;
  // A trailing removal anchors on the line before it: put the note above the removals instead.
  const after = rows.slice(i + 1);
  if (after.length && after.every((r) => r.type === 'del')) return i + 1;
  while (i > 0 && rows[i - 1].type === 'del') i -= 1;
  return i;
}

/** Does the note sit on a changed line? A note must sit on the change it explains. */
export function noteOnChange(file, note) {
  return changedLines(file).has(note?.line);
}
