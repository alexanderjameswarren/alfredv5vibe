import { FILE_STATUSES, changedLines, diffRows, hunks, noteAnchor, noteOnChange, parsePatch } from './codeDiff';

// 7b.1 s9: the desktop helper's patches (git diff -U10, no colour), as git writes them.
const MODIFIED = [
  'diff --git a/A.cls b/A.cls',
  'index 1111111..2222222 100644',
  '--- a/A.cls',
  '+++ b/A.cls',
  '@@ -3,4 +3,4 @@ public class A {',
  ' one',
  '-two',
  '+TWO',
  ' three',
  ' four',
  '@@ -20,3 +20,4 @@',
  ' x',
  '+y',
  ' z',
  '-gone',
  '\\ No newline at end of file',
  '',
].join('\n');
const ADDED = 'diff --git a/B.cls b/B.cls\nnew file mode 100644\n--- /dev/null\n+++ b/B.cls\n@@ -0,0 +1,3 @@\n+a\n+b\n+c\n';
const DELETED = 'diff --git a/C.cls b/C.cls\ndeleted file mode 100644\n--- a/C.cls\n+++ /dev/null\n@@ -1,2 +0,0 @@\n-p\n-q\n';

describe('parsePatch', () => {
  test('numbers each side, skips the header and the no-newline line, and counts what lies between hunks', () => {
    const hs = parsePatch(MODIFIED);
    expect(hs).toHaveLength(2);
    expect(hs[0].hiddenBefore).toBe(2);
    expect(hs[0].rows).toEqual([
      { type: 'same', oldNo: 3, newNo: 3, text: 'one' },
      { type: 'del', oldNo: 4, newNo: null, text: 'two' },
      { type: 'add', oldNo: null, newNo: 4, text: 'TWO' },
      { type: 'same', oldNo: 5, newNo: 5, text: 'three' },
      { type: 'same', oldNo: 6, newNo: 6, text: 'four' },
    ]);
    expect(hs[1].hiddenBefore).toBe(13);
    expect(hs[1].rows.map((r) => r.type)).toEqual(['same', 'add', 'same', 'del']);
    expect(hs[1].rows[3]).toEqual({ type: 'del', oldNo: 22, newNo: null, text: 'gone' });
  });

  test('an added file is all added from line 1; a deleted file all removed', () => {
    expect(diffRows({ status: 'added', patch: ADDED })).toEqual([
      { type: 'add', oldNo: null, newNo: 1, text: 'a' },
      { type: 'add', oldNo: null, newNo: 2, text: 'b' },
      { type: 'add', oldNo: null, newNo: 3, text: 'c' },
    ]);
    expect(hunks({ status: 'added', patch: ADDED })[0].hiddenBefore).toBe(0);
    expect(diffRows({ status: 'deleted', patch: DELETED }).map((r) => [r.type, r.oldNo])).toEqual([['del', 1], ['del', 2]]);
  });

  test('a rename alone, or no patch, has no hunks', () => {
    expect(parsePatch('diff --git a/D.cls b/E.cls\nsimilarity index 100%\nrename from D.cls\nrename to E.cls\n')).toEqual([]);
    expect(parsePatch(undefined)).toEqual([]);
  });

  test('git reports four statuses', () => {
    expect(FILE_STATUSES).toEqual(['added', 'modified', 'deleted', 'renamed']);
  });
});

describe('notes on changes', () => {
  const file = { path: 'A.cls', status: 'modified', patch: MODIFIED };

  test('added lines, the line after a removal, and a hunk-final removal on the line before', () => {
    expect([...changedLines(file)].sort((a, b) => a - b)).toEqual([4, 21, 22]);
    expect(noteOnChange(file, { line: 4 })).toBe(true);
    expect(noteOnChange(file, { line: 3 })).toBe(false);
  });

  test('a deleted file takes old line numbers', () => {
    const del = { path: 'C.cls', status: 'deleted', patch: DELETED };
    expect(noteOnChange(del, { line: 2 })).toBe(true);
    expect(noteAnchor(diffRows(del), { line: 2 }, del)).toBe(1);
  });

  test('a note sits above the removal it explains; a line not drawn gives -1', () => {
    const rows = hunks(file)[0].rows;
    expect(noteAnchor(rows, { line: 4 }, file)).toBe(1);
    expect(noteAnchor(rows, { line: 40 }, file)).toBe(-1);
    const tail = hunks(file)[1].rows;
    // Line 22 is z, the line before the hunk-final removal: the note goes above the removal.
    expect(noteAnchor(tail, { line: 22 }, file)).toBe(3);
  });
});
