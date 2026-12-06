// 7b.1 s11, s13 (contract 7b revision 5, section 9): the approve page's tag for one SELECT of an sf_read.
//
// "Counts only" when the SELECT list holds only:
//   - COUNT() or COUNT(x);
//   - aggregates: SUM, AVG, MIN, MAX, and COUNT_DISTINCT (Alex, s13 Q1);
//   - Id, CreatedDate, LastModifiedDate.
// Any other field makes it "Returns record values: <those fields>", grouped fields included: a field in GROUP BY
// comes back as one value per group, so it is a record value. The IWH verification example
// ("SELECT actblue__APIID__c, COUNT(Id) ... GROUP BY actblue__APIID__c HAVING COUNT(Id) > 1") reads
// "Returns record values: actblue__APIID__c", since it returns each duplicated API Id.
//
// Subqueries, TYPEOF and FIELDS() always count as record values. This is a label for Alex, not a guard: the helper
// and Salesforce judge the query itself.

const AGGREGATE = /^(COUNT|COUNT_DISTINCT|SUM|AVG|MIN|MAX)\s*\(/i;
const SAFE_FIELDS = ["id", "createddate", "lastmodifieddate"];
const UNREADABLE = "Returns record values: (could not read the field list)";

/**
 * Split text on top-level commas: never inside brackets or quotes.
 * @param {string} s
 * @returns {string[]}
 */
function splitTop(s) {
  const out = [];
  let depth = 0;
  let quote = false;
  let cur = "";
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (quote) {
      cur += c;
      if (c === "\\") { cur += s[i + 1] ?? ""; i += 1; } else if (c === "'") quote = false;
      continue;
    }
    if (c === "'") quote = true;
    else if (c === "(") depth += 1;
    else if (c === ")") depth -= 1;
    if (c === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

/**
 * The top-level words of a query with their positions, skipping brackets and quoted text, so a FROM inside a
 * subquery or a string is never taken for the query's own.
 * @param {string} s
 * @returns {{word: string, at: number, end: number}[]}
 */
function topWords(s) {
  const words = [];
  let depth = 0;
  let quote = false;
  const re = /[A-Za-z_]/;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (quote) {
      if (c === "\\") i += 1; else if (c === "'") quote = false;
      continue;
    }
    if (c === "'") { quote = true; continue; }
    if (c === "(") { depth += 1; continue; }
    if (c === ")") { depth -= 1; continue; }
    if (depth === 0 && re.test(c) && (i === 0 || !/[A-Za-z0-9_.]/.test(s[i - 1]))) {
      let j = i;
      while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j += 1;
      words.push({ word: s.slice(i, j).toUpperCase(), at: i, end: j });
      i = j - 1;
    }
  }
  return words;
}

/** An item without its alias: "COUNT(Id) n" -> "COUNT(Id)", "Status__c" -> "Status__c". */
function withoutAlias(item) {
  const m = /^(.*\))\s+[A-Za-z_][A-Za-z0-9_]*$/.exec(item);
  if (m) return m[1].trim();
  const parts = item.split(/\s+/);
  return parts.length === 2 && /^[A-Za-z_][\w.]*$/.test(parts[0]) && /^[A-Za-z_]\w*$/.test(parts[1]) ? parts[0] : item;
}

const norm = (s) => s.replace(/\s+/g, "").toLowerCase();

/**
 * The page's tag for one SELECT.
 * @param {string} soql
 * @returns {string} "Counts only" or "Returns record values: <fields>"
 */
export function readLabel(soql) {
  if (typeof soql !== "string") return UNREADABLE;
  const s = soql.trim();
  const words = topWords(s);
  if (!words.length || words[0].word !== "SELECT") return UNREADABLE;
  const from = words.find((w) => w.word === "FROM");
  if (!from) return UNREADABLE;
  const list = splitTop(s.slice(words[0].end, from.at));
  if (!list.length || list.some((x) => !x)) return UNREADABLE;

  const values = [];
  for (const raw of list) {
    const item = withoutAlias(raw);
    if (/^\(/.test(item) || /^TYPEOF\b/i.test(item) || /^FIELDS\s*\(/i.test(item)) { values.push(raw); continue; }
    if (AGGREGATE.test(item)) continue;
    if (SAFE_FIELDS.includes(norm(item))) continue;
    values.push(item);
  }
  return values.length ? `Returns record values: ${values.join(", ")}` : "Counts only";
}
