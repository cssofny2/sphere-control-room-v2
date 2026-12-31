// Builds src/features/history.json: the complete chronological record shown in
// Version & Changes (#/changelog). Sources, and only these sources:
//   1. git history reachable from HEAD (every commit, merges included),
//   2. GitHub pull requests (all states) when GITHUB_TOKEN/GH_TOKEN is set
//      (the update-history workflow provides one), or from --prs-file <path>,
//      or preserved from the existing history.json when neither is available
//      so an offline regeneration never drops closed-unmerged PRs,
//   3. the curated entries in CHANGELOG.md.
// Nothing is invented: titles/dates are copied verbatim from those records.
// A live-lab link (https://lab.spheredesci.org/#/route) is added only when the
// record names a workspace page (explicit #/route, page keyword, or, for
// commits, a changed path under that page's source); otherwise the entry
// links to its PR/commit/CHANGELOG.md source.
//
// Run: node scripts/build-history.mjs [--check] [--prs-file <path>] [--union]
// The update-history workflow commits the regenerated file after every push
// to main; its own "chore(changelog): update complete history" commits are
// excluded below so regenerating on top of one is a no-op (no loop).
// --union is the Vercel build-time mode (vercel.json buildCommand): the clone
// there may be shallow and unauthenticated, so it best-effort unshallows,
// fetches pull requests for this public repo without a token, merges the
// result over the committed history.json (fresh curated entries always win,
// recorded commits/PRs are never dropped), and never fails the deploy — on
// any error the committed history.json is used as-is. Either mechanism alone
// keeps the live page current; together the repo copy stays current too.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(root, 'src/features/history.json');
const LAB = 'https://lab.spheredesci.org';
// Mirror of PAGE_IDS in src/features/route.ts.
const PAGE_IDS = ['mission', 'overview', 'dashboard', 'chamber', 'copilot', 'protocol', 'overdrive', 'timeline', 'spatial', 'vna', 'ldv', 'scope', 'clock', 'runs', 'insights', 'notebook', 'training', 'challenges', 'faults', 'learn', 'settings', 'changelog'];
const HISTORY_COMMIT_PREFIX = 'chore(changelog): update complete history';
const UNION = process.argv.includes('--union');

const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

function repoSlug() {
  try {
    const url = git(['remote', 'get-url', 'origin']).trim();
    const m = /github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/.exec(url);
    if (m) return `${m[1]}/${m[2]}`;
  } catch { /* fall through */ }
  return 'cssofny2/sphere-control-room-v2';
}
const REPO = repoSlug();
const GH = `https://github.com/${REPO}`;

// --- live-lab route inference -------------------------------------------------
const KEYWORD_ROUTES = [
  [/\b(changelog|version & changes|version and changes)\b/i, 'changelog'],
  [/\b(ldv|vibrometer|laser doppler)\b/i, 'ldv'],
  [/\bvna\b/i, 'vna'],
  [/\b(oscilloscope|scope)\b/i, 'scope'],
  [/\b(rubidium|clock)\b/i, 'clock'],
  [/\boverdrive\b/i, 'overdrive'],
  [/\b(loc-1|protocol)\b/i, 'protocol'],
  [/\b(insights|allan deviation)\b/i, 'insights'],
  [/\btimeline\b/i, 'timeline'],
  [/\bspatial\b/i, 'spatial'],
  [/\b(learning paths?|curriculum|lessons?)\b/i, 'learn'],
  [/\b(settings|display & units|display units)\b/i, 'settings'],
  [/\b(copilot|dr\.? wire|technician)\b/i, 'copilot'],
  [/\bnotebook\b/i, 'notebook'],
  [/\b(experiment runs|run library|run review|scan plans?|plan builder)\b/i, 'runs'],
  [/\b(challenges?)\b/i, 'challenges'],
  [/\bfaults?\b/i, 'faults'],
  [/\btraining\b/i, 'training'],
  [/\b(chamber|engineering twin|realistic lab|3d lab)\b/i, 'chamber'],
  [/\b(lab overview|overview)\b/i, 'overview'],
  [/\b(dashboard|operator console)\b/i, 'dashboard'],
];
const PATH_ROUTES = [
  [/^src\/features\/ChangelogPage\.tsx$|^src\/features\/changelog/, 'changelog'],
  [/^src\/features\/Ldv|^src\/features\/ldv/, 'ldv'],
  [/^src\/features\/Timeline\.tsx$/, 'timeline'],
  [/^src\/features\/SettingsPage\.tsx$/, 'settings'],
  [/^src\/insights\//, 'insights'],
  [/^src\/protocol\//, 'protocol'],
  [/^src\/overdrive\//, 'overdrive'],
  [/^src\/curriculum\//, 'learn'],
  [/^src\/spatial\//, 'spatial'],
  [/^src\/overview\//, 'overview'],
  [/^src\/technician\//, 'copilot'],
  [/^src\/engineering\//, 'chamber'],
];

function labUrlFor(text, changedPaths = []) {
  const explicit = /#\/([a-z]+)/.exec(text || '');
  if (explicit && PAGE_IDS.includes(explicit[1])) return `${LAB}/#/${explicit[1]}`;
  for (const [re, page] of KEYWORD_ROUTES) if (re.test(text || '')) return `${LAB}/#/${page}`;
  for (const p of changedPaths) {
    for (const [re, page] of PATH_ROUTES) if (re.test(p)) return `${LAB}/#/${page}`;
  }
  return null;
}

// --- 1. commits ---------------------------------------------------------------
function commitType(subject, parents) {
  if (parents.length > 1 || /^merge\b/i.test(subject)) return 'merge';
  const m = /^(\w+)(?:\([^)]*\))?!?:/.exec(subject);
  const kind = (m?.[1] || '').toLowerCase();
  if (kind === 'feat') return 'addition';
  if (kind === 'fix') return 'correction';
  if (kind === 'docs') return 'documentation';
  if (['chore', 'build', 'ci', 'deps'].includes(kind) || /^chore\(deps\)/.test(subject)) return 'maintenance';
  if (kind === 'perf') return 'performance';
  if (kind === 'test') return 'test';
  if (kind === 'refactor' || kind === 'style') return 'modification';
  if (/\b(fix|fixed|fixes|correct|correction|repair|restore|restored)\b/i.test(subject)) return 'correction';
  if (/\b(add|added|adds|introduce|new)\b/i.test(subject)) return 'addition';
  if (/\b(remove|removed|delete|untrack)\b/i.test(subject)) return 'removal';
  return 'modification';
}

function commitEntries() {
  if (UNION) {
    try {
      if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') {
        execFileSync('git', ['fetch', '--unshallow', '--quiet'], { cwd: root, timeout: 60000 });
      }
    } catch { /* shallow is fine: --union keeps recorded commits */ }
  }
  // One pass: each record starts with \x1e, header fields are separated by
  // \x1f, then the commit's changed paths (one per line) from --name-only.
  const raw = git(['log', '--date=iso-strict', '--name-only', '--format=%x1e%H%x1f%ad%x1f%P%x1f%s']);
  const entries = [];
  for (const chunk of raw.split('\x1e')) {
    const lines = chunk.split('\n').filter(l => l.trim() !== '');
    if (!lines.length) continue;
    const [sha, date, parentsRaw, ...subjectParts] = lines[0].split('\x1f');
    const subject = subjectParts.join('\x1f').trim();
    if (!sha || !subject || subject.startsWith(HISTORY_COMMIT_PREFIX)) continue;
    const parents = (parentsRaw || '').split(' ').filter(Boolean);
    const entry = {
      id: `commit:${sha}`,
      date,
      type: commitType(subject, parents),
      source: 'commit',
      title: subject,
      ref: sha.slice(0, 7),
      url: `${GH}/commit/${sha}`,
    };
    const labUrl = labUrlFor(subject, lines.slice(1).map(l => l.trim()));
    if (labUrl) entry.labUrl = labUrl;
    entries.push(entry);
  }
  return entries;
}

// --- 2. pull requests ---------------------------------------------------------
function prEntry(pr) {
  const merged = pr.merged_at || null;
  const date = merged || pr.closed_at || pr.created_at;
  const entry = {
    id: `pr:${pr.number}`,
    date,
    type: 'pull-request',
    source: 'pull-request',
    title: pr.title,
    ref: `#${pr.number}`,
    url: pr.html_url || `${GH}/pull/${pr.number}`,
    status: merged ? 'merged' : (pr.state === 'open' ? 'open' : 'closed'),
  };
  const labUrl = labUrlFor(pr.title);
  if (labUrl) entry.labUrl = labUrl;
  return entry;
}

async function fetchPullRequests(token) {
  const prs = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/repos/${REPO}/pulls?state=all&per_page=100&page=${page}`, {
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'sphere-control-room-v2 build-history',
      },
    });
    if (!res.ok) throw new Error(`GitHub pulls API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const batch = await res.json();
    prs.push(...batch);
    if (batch.length < 100) break;
  }
  return prs;
}

function readPrsFile(file) {
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (Array.isArray(parsed)) return parsed;
  // Muse GitHub connector wrapper: { result: { content: [{ text: "[...]" }] } }
  const text = parsed?.result?.content?.[0]?.text;
  if (typeof text === 'string') return JSON.parse(text);
  throw new Error(`--prs-file ${file}: expected a JSON array of pull requests`);
}

async function pullRequestEntries() {
  const fileArg = process.argv.indexOf('--prs-file');
  if (fileArg >= 0 && process.argv[fileArg + 1]) {
    return readPrsFile(process.argv[fileArg + 1]).map(prEntry);
  }
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if ((token || UNION) && process.env.HISTORY_SKIP_PR_FETCH !== '1') {
    try {
      return (await fetchPullRequests(token)).map(prEntry);
    } catch (err) {
      if (process.env.HISTORY_REQUIRE_PRS === '1') throw err;
      console.error(`warning: pull request fetch failed (${err.message}); preserving recorded PR entries`);
    }
  }
  if (fs.existsSync(outFile)) {
    const prev = JSON.parse(fs.readFileSync(outFile, 'utf8'));
    const kept = (prev.entries || []).filter(e => e.source === 'pull-request');
    if (kept.length) return kept;
  }
  console.error('warning: no pull request source and no recorded PR entries; history will contain commits and curated entries only');
  return [];
}

// --- 3. curated CHANGELOG.md entries ------------------------------------------
const RELEASE_HEADING = /^##\s+(?:\[([^\]]+)\]|(Unreleased))(?:\s*-\s*(\d{4}-\d{2}-\d{2}))?\s*$/i;
const CATEGORY_HEADING = /^###\s+(.+?)\s*$/;
const BULLET_LINE = /^-\s+(.+)$/;
const ITEM_DATE_PREFIX = /^(?:\*\*(\d{4}-\d{2}-\d{2})\*\*|(\d{4}-\d{2}-\d{2}))\s*(?:—|--|-|:)\s*(.+)$/;
const CATEGORY_TYPES = { added: 'addition', changed: 'modification', fixed: 'correction', security: 'security', removed: 'removal', deprecated: 'modification' };

function curatedType(category, text) {
  if (category && CATEGORY_TYPES[category.toLowerCase()]) return CATEGORY_TYPES[category.toLowerCase()];
  if (/^(added|add|new)\b/i.test(text)) return 'addition';
  if (/^(fixed|fix|corrected)\b/i.test(text)) return 'correction';
  if (/^(removed|remove)\b/i.test(text)) return 'removal';
  if (/^(security|hardening)\b/i.test(text)) return 'security';
  if (/^(updated|changed|upgraded|maintenance|performance|fewer|deep links|offline|embed|compare|spatial|reproducibility|validated|durable|run library|measurement|quality|dashboard|accessibility|dialogs|screen readers|colour|mobile|csv|the |a |an |one |ten |learning|live|dr\.|run review)/i.test(text)) return 'modification';
  return 'release-note';
}

function curatedEntries() {
  const md = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const entries = [];
  let version = null, releaseDate = null, category = null, index = 0;
  for (const rawLine of md.replace(/\r\n/g, '\n').split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const rel = RELEASE_HEADING.exec(line);
    if (rel) {
      version = (rel[1] || rel[2] || '').trim();
      releaseDate = rel[3] ?? null;
      category = null;
      index = 0;
      continue;
    }
    if (!version) continue;
    const cat = CATEGORY_HEADING.exec(line);
    if (cat) { category = cat[1].trim(); continue; }
    const bullet = BULLET_LINE.exec(line);
    if (!bullet) continue;
    let text = bullet[1].trim();
    let date = releaseDate;
    const dated = ITEM_DATE_PREFIX.exec(text);
    if (dated) { date = dated[1] || dated[2] || releaseDate; text = dated[3].trim(); }
    const entry = {
      id: `changelog:${version}:${index++}`,
      date,
      type: curatedType(category, text),
      source: 'changelog',
      title: text,
      ref: version.toLowerCase() === 'unreleased' ? 'Unreleased' : `v${version}`,
      url: `${GH}/blob/main/CHANGELOG.md`,
    };
    if (category) entry.category = category;
    const labUrl = labUrlFor(text);
    if (labUrl) entry.labUrl = labUrl;
    entries.push(entry);
  }
  return entries;
}

// --- assemble -----------------------------------------------------------------
const SOURCE_ORDER = { 'pull-request': 0, commit: 1, changelog: 2 };
const sortKey = e => (e.date ? Date.parse(e.date) : Number.NEGATIVE_INFINITY);

async function buildEntries() {
  const fresh = [...await pullRequestEntries(), ...commitEntries(), ...curatedEntries()];
  if (UNION && fs.existsSync(outFile)) {
    const seen = new Set(fresh.map(e => e.id));
    const recorded = (JSON.parse(fs.readFileSync(outFile, 'utf8')).entries || [])
      .filter(e => e.source !== 'changelog' && !seen.has(e.id));
    fresh.push(...recorded);
  }
  return fresh.sort((a, b) =>
    (sortKey(b) - sortKey(a)) ||
    ((SOURCE_ORDER[a.source] ?? 9) - (SOURCE_ORDER[b.source] ?? 9)) ||
    (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
}

let entries;
try {
  entries = await buildEntries();
} catch (err) {
  if (!UNION) throw err;
  console.error(`warning: history regeneration failed (${err.message}); using committed history.json`);
  process.exit(0);
}

const ids = new Set();
for (const e of entries) {
  if (ids.has(e.id)) throw new Error(`Duplicate history id ${e.id}`);
  ids.add(e.id);
  if (!e.title || !e.type || !e.url) throw new Error(`Incomplete history entry ${e.id}`);
}

const counts = {};
for (const e of entries) counts[e.source] = (counts[e.source] || 0) + 1;
const dated = entries.filter(e => e.date);
const out = JSON.stringify({
  generatedBy: 'scripts/build-history.mjs',
  sources: ['git log (HEAD)', `GitHub pull requests (${REPO}, all states)`, 'CHANGELOG.md'],
  count: entries.length,
  counts,
  newest: dated[0]?.date?.slice(0, 10) ?? null,
  oldest: dated[dated.length - 1]?.date?.slice(0, 10) ?? null,
  entries,
}, null, 1) + '\n';

if (process.argv.includes('--check')) {
  const cur = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : '';
  if (cur.replace(/\r\n/g, '\n') !== out) {
    console.error('src/features/history.json is stale. Run: npm run build:history');
    process.exit(1);
  }
  console.log(`PASS history.json is in sync (${entries.length} entries)`);
} else {
  fs.writeFileSync(outFile, out);
  console.log(`Wrote ${entries.length} history entries (${Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(', ')})`);
}
