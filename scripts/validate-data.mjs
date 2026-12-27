import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import katex from 'katex';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');
const PROBLEMS_PATH = path.join(APP_ROOT, 'src', 'data', 'problems.json');

const data = JSON.parse(fs.readFileSync(PROBLEMS_PATH, 'utf8'));

function fail(msg) {
  console.error(`VALIDATION FAILED: ${msg}`);
  process.exit(1);
}

// 1. Structural assertions
if (!Array.isArray(data.problems) || data.problems.length !== 200) {
  fail(`Expected 200 problems, got ${data.problems?.length}`);
}
if (!Array.isArray(data.patterns) || data.patterns.length !== 36) {
  fail(`Expected 36 patterns, got ${data.patterns?.length}`);
}
if (!Array.isArray(data.modules) || data.modules.length !== 6) {
  fail(`Expected 6 modules, got ${data.modules?.length}`);
}

const fmtCount = { MCQ: 0, MSQ: 0, NAT: 0 };
const marksCount = { 1: 0, 2: 0 };
const mcqLetters = { A: 0, B: 0, C: 0, D: 0 };
const msqSizes = { 1: 0, 2: 0, 3: 0, 4: 0 };
const patternCounts = new Map();

const oosBanlist = [
  'PGF',
  'probability generating',
  'Lognormal',
  'Popoviciu',
  "Stein's",
  'Wick',
  'Isserlis',
  'Rayleigh',
  'Pareto',
  'confidence interval',
  'jointly normal',
  'harmonic mean',
  'geometric mean',
  "Wald's identity",
  'Lukacs',
  'Sheppard',
  'Delta method',
];

function checkKatex(text, context) {
  // Split display math $$...$$ first
  const parts = String(text).split(/(\$\$[\s\S]+?\$\$)/g);
  for (const part of parts) {
    if (part.startsWith('$$') && part.endsWith('$$')) {
      const expr = part.slice(2, -2);
      try {
        katex.renderToString(expr, { displayMode: true, throwOnError: true, strict: 'ignore' });
      } catch (err) {
        fail(`KaTeX display error in ${context}: ${err.message}\n  expr: ${expr}`);
      }
      continue;
    }
    // Check inline $...$
    const inlineParts = part.split(/((?<!\\)\$(?:\\.|[^$\\])+?(?<!\\)\$)/g);
    for (const ip of inlineParts) {
      if (ip.startsWith('$') && ip.endsWith('$') && ip.length >= 2) {
        const expr = ip.slice(1, -1);
        try {
          katex.renderToString(expr, { displayMode: false, throwOnError: true, strict: 'ignore' });
        } catch (err) {
          fail(`KaTeX inline error in ${context}: ${err.message}\n  expr: ${expr}`);
        }
      }
    }
  }
}

let katexChecks = 0;
for (const pat of data.patterns) {
  if (!pat.title || !pat.spotItFast || !pat.traps) {
    fail(`Pattern ${pat.id} missing title/spotItFast/traps`);
  }
  if (pat.title.includes(' | ') || pat.traps.includes(' | ') || pat.spotItFast.includes(' | ')) {
    fail(`Pattern ${pat.id} has corrupted table pipe delimiter in title/traps/spotItFast`);
  }
  if (!pat.shortNotesRefs || pat.shortNotesRefs.length < 2) {
    fail(`Pattern ${pat.id} has suspicious shortNotesRefs: "${pat.shortNotesRefs}"`);
  }
  if (pat.id === 'P35' && pat.spotItFast.includes('F(x^-)')) {
    fail('Pattern P35 spotItFast still contains the buggy discrete min formula F(x^-)');
  }
  checkKatex(pat.title, `pattern ${pat.id} title`);
  checkKatex(pat.spotItFast, `pattern ${pat.id} spotItFast`);
  checkKatex(pat.traps, `pattern ${pat.id} traps`);
  katexChecks += 3;
}

for (let i = 0; i < data.problems.length; i++) {
  const q = data.problems[i];
  const expectedNum = i + 1;
  if (q.number !== expectedNum) {
    fail(`Non-consecutive question number: expected Q${expectedNum}, got Q${q.number}`);
  }
  if (!q.statement?.trim()) fail(`Empty statement at Q${q.number}`);
  if (!q.commonMistake?.trim()) fail(`Empty commonMistake at Q${q.number}`);
  if (!Array.isArray(q.solutionSteps) || q.solutionSteps.length === 0) {
    fail(`Empty solutionSteps at Q${q.number}`);
  }
  if (!q.spotItFast?.trim()) fail(`Empty spotItFast at Q${q.number}`);

  fmtCount[q.format] = (fmtCount[q.format] || 0) + 1;
  marksCount[q.marks] = (marksCount[q.marks] || 0) + 1;
  patternCounts.set(q.patternId, (patternCounts.get(q.patternId) || 0) + 1);

  if (q.format === 'MCQ') {
    if (q.options.length !== 4) fail(`Q${q.number} MCQ needs 4 options`);
    if (!['A', 'B', 'C', 'D'].includes(q.answer.correct)) fail(`Bad MCQ key Q${q.number}`);
    mcqLetters[q.answer.correct] += 1;
  } else if (q.format === 'MSQ') {
    if (q.options.length !== 4) fail(`Q${q.number} MSQ needs 4 options`);
    if (!Array.isArray(q.answer.correct) || q.answer.correct.length < 1) {
      fail(`Bad MSQ key Q${q.number}`);
    }
    msqSizes[q.answer.correct.length] += 1;
  } else if (q.format === 'NAT') {
    if (!Number.isFinite(q.answer.value) || !Number.isFinite(q.answer.min) || !Number.isFinite(q.answer.max)) {
      fail(`Bad NAT key Q${q.number}`);
    }
  } else {
    fail(`Unknown format ${q.format} at Q${q.number}`);
  }

  // OOS check strictly on statements & options
  const stemAndOpts = [q.statement, ...q.options.map((o) => o.text)].join('\n');
  for (const term of oosBanlist) {
    const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (re.test(stemAndOpts)) {
      fail(`Out-of-syllabus term "${term}" in Q${q.number} stem/options`);
    }
  }

  // KaTeX check on every field
  checkKatex(q.statement, `Q${q.number} statement`);
  katexChecks += 1;
  for (const opt of q.options) {
    checkKatex(opt.text, `Q${q.number} option ${opt.id}`);
    katexChecks += 1;
  }
  for (const [si, step] of q.solutionSteps.entries()) {
    checkKatex(step, `Q${q.number} step ${si + 1}`);
    katexChecks += 1;
  }
  checkKatex(q.commonMistake, `Q${q.number} commonMistake`);
  katexChecks += 1;
}

if (fmtCount.MCQ + fmtCount.MSQ + fmtCount.NAT !== 200) {
  fail(`Unexpected format mix sum: ${JSON.stringify(fmtCount)}`);
}
const mcqVals = Object.values(mcqLetters);
if (Math.max(...mcqVals) - Math.min(...mcqVals) > 1) {
  fail(`Unbalanced MCQ keys: ${JSON.stringify(mcqLetters)}`);
}
if (![1, 2, 3, 4].every((sz) => msqSizes[sz] > 0)) {
  fail(`Missing MSQ true-option size in: ${JSON.stringify(msqSizes)}`);
}
if (marksCount[1] <= 0 || marksCount[2] <= 0) {
  fail(`Expected both 1-mark (Core) and 2-mark questions, got ${JSON.stringify(marksCount)}`);
}
for (const pat of data.patterns) {
  if ((patternCounts.get(pat.id) || 0) < 5) {
    fail(`Pattern ${pat.id} has ${patternCounts.get(pat.id) || 0} questions (expected >= 5)`);
  }
}

console.log('DATA VALIDATION PASSED (0 ERRORS)');
console.log(`  Problems: ${data.problems.length} | Patterns: ${data.patterns.length} | Modules: ${data.modules.length}`);
console.log(`  Formats: ${JSON.stringify(fmtCount)} | Marks: ${JSON.stringify(marksCount)} | MCQ balance: ${JSON.stringify(mcqLetters)} | MSQ sizes: ${JSON.stringify(msqSizes)}`);
console.log(`  KaTeX fields verified: ${katexChecks} | OOS syllabus leaks: 0`);
