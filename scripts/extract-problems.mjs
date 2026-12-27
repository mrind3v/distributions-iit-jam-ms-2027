import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');
const SOURCE_MD = path.resolve(
  APP_ROOT,
  '..',
  'Distributions_Limit_Theorems_Sampling_JAM_MS_2027_Problem_Set.md',
);
const OUT_PROBLEMS = path.join(APP_ROOT, 'src', 'data', 'problems.json');
const OUT_UNITS_COPY = path.join(APP_ROOT, 'src', 'data', 'units', 'distributions-2027.json');

const md = fs.readFileSync(SOURCE_MD, 'utf8');

function stripMarkdownBoldCode(str) {
  return str.replace(/^\*\*|\*\*$/g, '').replace(/^`|`$/g, '').trim();
}

// Math-aware Markdown table row splitter (ignores '|' inside $...$ spans and escaped '\|')
function splitMdTableRow(line) {
  const cells = [];
  let buf = '';
  let inMath = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '\\' && i + 1 < line.length && (line[i + 1] === '|' || line[i + 1] === '$')) {
      buf += ch + line[i + 1];
      i += 1;
      continue;
    }
    if (ch === '$') {
      inMath = !inMath;
      buf += ch;
    } else if (ch === '|' && !inMath) {
      cells.push(buf.trim());
      buf = '';
    } else {
      buf += ch;
    }
  }
  cells.push(buf.trim());
  // Drop leading/trailing empty entries produced by outer pipes
  if (cells.length >= 2 && cells[0] === '' && cells[cells.length - 1] === '') {
    return cells.slice(1, -1);
  }
  return cells;
}

// 1. Parse Section 1.4 Master Pattern Taxonomy
const taxSection = md.split('### 1.4 Master Pattern Taxonomy')[1].split('\n---\n')[0];
const patterns = [];
for (const line of taxSection.split('\n')) {
  if (!line.startsWith('| **`P')) continue;
  const cols = splitMdTableRow(line);
  if (cols.length !== 7) {
    throw new Error(`Expected 7 columns in taxonomy row, got ${cols.length}: ${line}`);
  }
  const [rawId, module, rawTitle, rawNotes, rawPyq, traps, spotItFast] = cols;
  const idMatch = rawId.match(/`(P\d{2})`/);
  if (!idMatch) {
    throw new Error(`Could not parse pattern ID from: ${rawId}`);
  }
  const id = idMatch[1];
  const gapMatch = rawTitle.match(/`\[(UNDER-REP|MISSING|MAJOR GAP)\]`/i);
  const cleanTitle = rawTitle
    .replace(/\*\*`\[(UNDER-REP|MISSING|MAJOR GAP)\]`\*\*/gi, '')
    .replace(/\*\*`\[(.*?)\]`\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  patterns.push({
    id,
    module,
    title: cleanTitle,
    gapFlag: gapMatch ? gapMatch[1].toUpperCase() : null,
    shortNotesRefs: rawNotes.replace(/`/g, '').trim(),
    pyqRefs: rawPyq.replace(/`/g, '').replace(/\*/g, '').trim(),
    traps: traps.trim(),
    spotItFast: spotItFast.trim(),
  });
}

if (patterns.length !== 36) {
  throw new Error(`Expected 36 patterns from taxonomy table, got ${patterns.length}`);
}

const patternMap = new Map(patterns.map((p) => [p.id, p]));

// 2. Parse Step 2 Modules & Questions
const step2 = md.split('## Step 2 —')[1].split('## Step 3 —')[0];
const modules = [];
const modHeaderRe = /^###\s+Module\s+([A-F])\s+—\s+(.+?)\s+\(`(P\d{2})`–`(P\d{2})`,\s*`(Q\d+)`–`(Q\d+)`\)/gm;
let mm;
while ((mm = modHeaderRe.exec(step2)) !== null) {
  modules.push({
    id: mm[1],
    title: mm[2].trim(),
    patternRange: `${mm[3]}–${mm[4]}`,
    questionRange: `${mm[5]}–${mm[6]}`,
  });
}
if (modules.length !== 6) {
  throw new Error(`Expected 6 modules, got ${modules.length}`);
}

// Parse each question block
const qHeaderRe = /^\*\*Q(\d+)\.\*\*\s+`\[PYQ-Style\]`\s+`\[(P\d{2})\]`\s+`\[Format:\s*(MCQ|MSQ|NAT)\]`\s+`\[Difficulty:\s*(Core|Exam-Standard|Trap-Heavy)\]`\s+`\[Target Time:\s*([0-9.]+)\s*min\]`(?:\s+`\[(Hybrid\/Twist)\]`)?$/gm;
const qStarts = [];
let qm;
while ((qm = qHeaderRe.exec(step2)) !== null) {
  qStarts.push({
    index: qm.index,
    endHeader: qm.index + qm[0].length,
    number: Number(qm[1]),
    patternId: qm[2],
    format: qm[3],
    difficulty: qm[4],
    targetTimeMin: Number(qm[5]),
    isHybridTwist: Boolean(qm[6]),
  });
}
if (qStarts.length !== 200) {
  throw new Error(`Expected 200 questions in Step 2, got ${qStarts.length}`);
}

const rawQuestions = new Map();
for (let i = 0; i < qStarts.length; i++) {
  const cur = qStarts[i];
  const nextIndex = i + 1 < qStarts.length ? qStarts[i + 1].index : step2.length;
  let body = step2.slice(cur.endHeader, nextIndex);
  // Strip trailing module / pattern headers or horizontal rules
  body = body.split(/\n(?:---|###\s|####\s)/)[0].trim();

  let statement = body;
  let options = [];

  if (cur.format === 'MCQ' || cur.format === 'MSQ') {
    const optStart = body.search(/^- \(A\)\s+/m);
    if (optStart === -1) {
      throw new Error(`Could not find options for Q${cur.number}`);
    }
    statement = body.slice(0, optStart).trim();
    const optBlock = body.slice(optStart).trim();
    const optLines = optBlock.split('\n');
    const parsedOpts = [];
    for (const line of optLines) {
      const om = line.match(/^- \(([A-D])\)\s+(.+)$/);
      if (om) {
        parsedOpts.push({ id: om[1], text: om[2].trim() });
      } else if (parsedOpts.length > 0 && line.trim()) {
        parsedOpts[parsedOpts.length - 1].text += ' ' + line.trim();
      }
    }
    if (parsedOpts.length !== 4 || parsedOpts.map((o) => o.id).join('') !== 'ABCD') {
      throw new Error(`Invalid options parsed for Q${cur.number}: ${JSON.stringify(parsedOpts)}`);
    }
    options = parsedOpts;
  }

  rawQuestions.set(cur.number, {
    ...cur,
    statement,
    options,
  });
}

// 3. Parse Section 3.1 Answer Key Table (sanity cross-check)
const keySection = md.split('### 3.1 Compact Answer Key')[1].split('### 3.2 Fast Exam-Hall Micro-Solutions')[0];
const tableKeyMap = new Map();
const tableRowRe = /\|\s*\*\*Q(\d+)\*\*\s*\|\s*`(P\d{2})`\s*\|\s*(MCQ|MSQ|NAT)\s*\|\s*([^|]+?)\s*(?=\|)/g;
let tk;
while ((tk = tableRowRe.exec(keySection)) !== null) {
  tableKeyMap.set(Number(tk[1]), {
    patternId: tk[2],
    format: tk[3],
    display: tk[4].trim(),
  });
}
if (tableKeyMap.size !== 200) {
  throw new Error(`Expected 200 entries in Section 3.1 table, got ${tableKeyMap.size}`);
}

// 4. Parse Section 3.2 Micro-Solutions
const solSection = md.split('### 3.2 Fast Exam-Hall Micro-Solutions')[1];
const solHeaderRe = /^\*\*Q(\d+)\.\*\*\s+`\[(P\d{2})\]`\s+`\[(MCQ|MSQ|NAT)\]`\s+\*\*Key:\*\*\s+`([^`]+)`(?:\s+\(`tol:\s*([^`]+)`\))?$/gm;
const sStarts = [];
let sm;
while ((sm = solHeaderRe.exec(solSection)) !== null) {
  sStarts.push({
    index: sm.index,
    endHeader: sm.index + sm[0].length,
    number: Number(sm[1]),
    patternId: sm[2],
    format: sm[3],
    key: sm[4].trim(),
    tol: sm[5] !== undefined ? Number(sm[5]) : null,
  });
}
if (sStarts.length !== 200) {
  throw new Error(`Expected 200 micro-solutions in Section 3.2, got ${sStarts.length}`);
}

const unitId = 'distributions-2027';
const problems = [];

for (let i = 0; i < sStarts.length; i++) {
  const cur = sStarts[i];
  const nextIndex = i + 1 < sStarts.length ? sStarts[i + 1].index : solSection.length;
  let body = solSection.slice(cur.endHeader, nextIndex);
  body = body.split(/\n(?:---|###\s)/)[0].trim();

  const bullets = [];
  for (const line of body.split('\n')) {
    if (/^- /.test(line)) {
      bullets.push(line.replace(/^- /, '').trim());
    } else if (bullets.length > 0 && line.trim()) {
      bullets[bullets.length - 1] += ' ' + line.trim();
    }
  }

  const mistakeIdx = bullets.findIndex((b) => /^\*\*Common Mistake:\*\*/i.test(b));
  if (mistakeIdx === -1) {
    throw new Error(`Missing Common Mistake in Q${cur.number}`);
  }
  const commonMistake = bullets[mistakeIdx].replace(/^\*\*Common Mistake:\*\*\s*/i, '').trim();
  const solutionSteps = bullets.filter((_, idx) => idx !== mistakeIdx);
  if (solutionSteps.length === 0) {
    throw new Error(`Missing solution steps in Q${cur.number}`);
  }

  const rq = rawQuestions.get(cur.number);
  if (!rq) throw new Error(`Missing question body for Q${cur.number}`);
  if (rq.patternId !== cur.patternId || rq.format !== cur.format) {
    throw new Error(`Metadata mismatch at Q${cur.number}`);
  }

  const tkEntry = tableKeyMap.get(cur.number);
  if (!tkEntry || tkEntry.patternId !== cur.patternId || tkEntry.format !== cur.format) {
    throw new Error(`Table key mismatch at Q${cur.number}`);
  }

  const pat = patternMap.get(cur.patternId);
  if (!pat) throw new Error(`Unknown pattern ${cur.patternId} at Q${cur.number}`);

  let answer;
  if (cur.format === 'MCQ') {
    answer = { kind: 'MCQ', correct: cur.key };
  } else if (cur.format === 'MSQ') {
    answer = {
      kind: 'MSQ',
      correct: cur.key.split(',').map((s) => s.trim()).sort(),
    };
  } else {
    const val = Number(cur.key);
    if (!Number.isFinite(val) || cur.tol === null || !Number.isFinite(cur.tol)) {
      throw new Error(`Invalid NAT key/tol at Q${cur.number}: ${cur.key}, ${cur.tol}`);
    }
    const tol = cur.tol;
    const min = Number((val - tol).toFixed(6));
    const max = Number((val + tol).toFixed(6));
    answer = {
      kind: 'NAT',
      value: val,
      tol,
      min,
      max,
      display: cur.key,
      isExact: tol === 0,
    };
  }

  const marks = rq.difficulty === 'Core' ? 1 : 2;
  problems.push({
    id: `${unitId}:Q${cur.number}`,
    unitId,
    number: cur.number,
    label: `Q${cur.number}`,
    module: pat.module,
    patternId: cur.patternId,
    format: cur.format,
    difficulty: rq.difficulty,
    marks,
    targetTimeMin: rq.targetTimeMin,
    isHybridTwist: rq.isHybridTwist,
    syllabusTag: 'JAM MS 2027 · Sec. 5–8',
    statement: rq.statement,
    options: rq.options,
    answer,
    solutionSteps,
    commonMistake,
    spotItFast: pat.spotItFast,
    trapNote: pat.traps,
  });
}

problems.sort((a, b) => a.number - b.number);

const dataset = {
  schemaVersion: '1.0.0',
  unitId,
  title: 'Univariate, Multivariate, Limit Theorems & Sampling Distributions',
  shortTitle: 'Distributions, Limits & Sampling',
  exam: 'IIT JAM MS 2027',
  syllabusSections: 'Sections 5, 6, 7 & 8',
  description:
    '200 strictly JAM MS 2027-aligned PYQ-style problems synthesized from official syllabus Sections 5–8, v2 short notes, and 2005–2026 PYQs (CI & out-of-unit items excluded).',
  sourceFile: 'Distributions_Limit_Theorems_Sampling_JAM_MS_2027_Problem_Set.md',
  modules,
  patterns,
  problems,
};

fs.mkdirSync(path.dirname(OUT_PROBLEMS), { recursive: true });
fs.mkdirSync(path.dirname(OUT_UNITS_COPY), { recursive: true });
const json = JSON.stringify(dataset, null, 2) + '\n';
fs.writeFileSync(OUT_PROBLEMS, json, 'utf8');
fs.writeFileSync(OUT_UNITS_COPY, json, 'utf8');

console.log(
  `Extracted ${problems.length} problems across ${patterns.length} patterns & ${modules.length} modules -> ${path.relative(APP_ROOT, OUT_PROBLEMS)}`,
);
