import type {
  AttemptRecord,
  MockConfig,
  MockPreset,
  MockSession,
  OptionId,
  PatternMeta,
  Problem,
  QuestionFormat,
  UserResponse,
} from '../types/trainer';

export function emptyResponseFor(format: QuestionFormat): UserResponse {
  if (format === 'MCQ') return { kind: 'MCQ', selected: null };
  if (format === 'MSQ') return { kind: 'MSQ', selected: [] };
  return { kind: 'NAT', raw: '' };
}

export function isResponseAttempted(response: UserResponse | undefined): boolean {
  if (!response) return false;
  if (response.kind === 'MCQ') return response.selected !== null;
  if (response.kind === 'MSQ') return response.selected.length > 0;
  return response.raw.trim().length > 0;
}

export function parseNumericInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  // Reject non-numeric expressions like "1/2" except clean decimal/scientific numbers
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(cleaned)) {
    return null;
  }
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function evaluateResponse(
  problem: Problem,
  response: UserResponse | undefined,
  negativeMarking: boolean,
): {
  attempted: boolean;
  isCorrect: boolean;
  marksAwarded: number;
  maxMarks: number;
  negativeApplied: boolean;
  invalidNumeric?: boolean;
} {
  const maxMarks = problem.marks;
  if (!isResponseAttempted(response)) {
    return { attempted: false, isCorrect: false, marksAwarded: 0, maxMarks, negativeApplied: false };
  }

  let isCorrect = false;
  let invalidNumeric = false;

  if (problem.answer.kind === 'MCQ' && response?.kind === 'MCQ') {
    isCorrect = response.selected === problem.answer.correct;
  } else if (problem.answer.kind === 'MSQ' && response?.kind === 'MSQ') {
    const userSet = [...new Set(response.selected)].sort();
    const keySet = [...problem.answer.correct].sort();
    isCorrect = userSet.length === keySet.length && userSet.every((opt, i) => opt === keySet[i]);
  } else if (problem.answer.kind === 'NAT' && response?.kind === 'NAT') {
    const num = parseNumericInput(response.raw);
    if (num === null) {
      invalidNumeric = true;
      isCorrect = false;
    } else {
      const eps = 1e-9;
      isCorrect = num >= problem.answer.min - eps && num <= problem.answer.max + eps;
    }
  }

  if (isCorrect) {
    return { attempted: true, isCorrect: true, marksAwarded: maxMarks, maxMarks, negativeApplied: false };
  }

  // JAM MS negative marking applies ONLY to wrong MCQ answers (-1/3 for 1m, -2/3 for 2m)
  const applyNegative = negativeMarking && problem.format === 'MCQ';
  const penalty = applyNegative ? -(maxMarks / 3) : 0;
  return {
    attempted: true,
    isCorrect: false,
    marksAwarded: penalty,
    maxMarks,
    negativeApplied: applyNegative,
    invalidNumeric,
  };
}

export function formatAnswerKey(problem: Problem): string {
  if (problem.answer.kind === 'MCQ') return problem.answer.correct;
  if (problem.answer.kind === 'MSQ') return `{${problem.answer.correct.join(', ')}}`;
  if (problem.answer.isExact) return `${problem.answer.display} (exact)`;
  return `${problem.answer.display} (range ${problem.answer.min} to ${problem.answer.max})`;
}

export function formatMarks(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function formatResponseSummary(response: UserResponse | undefined): string {
  if (!isResponseAttempted(response) || !response) return 'Unattempted';
  if (response.kind === 'MCQ') return response.selected ?? 'Unattempted';
  if (response.kind === 'MSQ') return `{${[...response.selected].sort().join(', ')}}`;
  return response.raw.trim();
}

export function toggleMsqOption(current: OptionId[], opt: OptionId): OptionId[] {
  const set = new Set(current);
  if (set.has(opt)) set.delete(opt);
  else set.add(opt);
  return [...set].sort() as OptionId[];
}

export interface PatternStats {
  pattern: PatternMeta;
  total: number;
  attempted: number;
  correct: number;
  wrong: number;
  accuracy: number | null;
  netMarks: number;
  maxMarks: number;
  isWeak: boolean;
}

export function computePatternStats(
  patterns: PatternMeta[],
  problems: Problem[],
  attempts: Record<string, AttemptRecord>,
  negativeMarking: boolean,
): PatternStats[] {
  const byPat = new Map<string, Problem[]>();
  for (const p of problems) {
    const list = byPat.get(p.patternId) ?? [];
    list.push(p);
    byPat.set(p.patternId, list);
  }

  return patterns.map((pattern) => {
    const list = byPat.get(pattern.id) ?? [];
    let attempted = 0;
    let correct = 0;
    let wrong = 0;
    let netMarks = 0;
    let maxMarks = 0;

    for (const q of list) {
      maxMarks += q.marks;
      const att = attempts[q.id];
      if (!att) continue;
      attempted += 1;
      const graded = evaluateResponse(q, att.response, negativeMarking);
      if (graded.isCorrect) correct += 1;
      else wrong += 1;
      netMarks += graded.marksAwarded;
    }

    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : null;
    const isWeak = wrong > 0 && (accuracy !== null && accuracy < 70);
    return {
      pattern,
      total: list.length,
      attempted,
      correct,
      wrong,
      accuracy,
      netMarks,
      maxMarks,
      isWeak,
    };
  });
}

export function getWeakPatternIds(stats: PatternStats[]): string[] {
  return stats
    .filter((s) => s.wrong > 0)
    .sort((a, b) => {
      const accA = a.accuracy ?? 100;
      const accB = b.accuracy ?? 100;
      if (accA !== accB) return accA - accB;
      return b.wrong - a.wrong;
    })
    .map((s) => s.pattern.id);
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getRecommendedFullSetDurationMin(problems: Problem[]): number {
  const totalTarget = problems.reduce((sum, q) => sum + q.targetTimeMin, 0);
  return Math.max(30, Math.ceil(totalTarget / 10) * 10);
}

export function getRecommendedModuleDurationMin(problems: Problem[], moduleId: string): number {
  const sum = problems
    .filter((q) => q.module === moduleId)
    .reduce((s, q) => s + q.targetTimeMin, 0);
  return Math.max(20, Math.ceil(sum / 5) * 5);
}

export function buildMockConfig(
  preset: MockPreset,
  problems: Problem[],
  weakPatternIds: string[],
  negativeMarking: boolean,
  moduleId?: string,
  durationOverrideMin?: number,
  shuffle = false,
): MockConfig {
  const seed = Date.now() & 0xfffffff;
  const pickByFormat = (pool: Problem[], counts: Record<QuestionFormat, number>) => {
    const out: Problem[] = [];
    (['MCQ', 'MSQ', 'NAT'] as QuestionFormat[]).forEach((fmt) => {
      const candidates = deterministicShuffle(
        pool.filter((p) => p.format === fmt),
        seed + fmt.charCodeAt(0),
      );
      out.push(...candidates.slice(0, counts[fmt]));
    });
    return out.sort((a, b) => a.number - b.number);
  };

  if (preset === 'ENTIRE_SET') {
    const selected = shuffle
      ? deterministicShuffle(problems, seed)
      : [...problems].sort((a, b) => a.number - b.number);
    return {
      preset,
      durationMin: durationOverrideMin ?? getRecommendedFullSetDurationMin(problems),
      negativeMarking,
      questionIds: selected.map((q) => q.id),
      title: `Full-Length Problem Set Test (${selected.length} Qs · All Modules)`,
      shuffle,
    };
  }

  if (preset === 'FULL_60') {
    const selected = pickByFormat(problems, { MCQ: 30, MSQ: 10, NAT: 20 });
    return {
      preset,
      durationMin: durationOverrideMin ?? 120,
      negativeMarking,
      questionIds: selected.map((q) => q.id),
      title: 'Full JAM-Style Sprint (60 Qs · 30 MCQ / 10 MSQ / 20 NAT)',
    };
  }

  if (preset === 'QUICK_30') {
    const selected = pickByFormat(problems, { MCQ: 12, MSQ: 8, NAT: 10 });
    return {
      preset,
      durationMin: durationOverrideMin ?? 60,
      negativeMarking,
      questionIds: selected.map((q) => q.id),
      title: 'Quick Timed Drill (30 Qs · Mixed Formats)',
    };
  }

  if (preset === 'MODULE') {
    const mod = moduleId ?? 'A';
    const selected = problems.filter((p) => p.module === mod).sort((a, b) => a.number - b.number);
    const estMin = getRecommendedModuleDurationMin(problems, mod);
    return {
      preset,
      moduleId: mod,
      durationMin: durationOverrideMin ?? estMin,
      negativeMarking,
      questionIds: selected.map((q) => q.id),
      title: `Module ${mod} Timed Sprint (${selected.length} Qs)`,
    };
  }

  // WEAK_PATTERNS
  const weakSet = new Set(weakPatternIds);
  const weakPool = problems.filter((p) => weakSet.has(p.patternId));
  const selected = (weakPool.length > 0 ? weakPool : problems.slice(0, 20)).slice(0, 25);
  const estMin = Math.max(25, Math.round(selected.reduce((s, q) => s + q.targetTimeMin, 0)));
  return {
    preset,
    durationMin: durationOverrideMin ?? estMin,
    negativeMarking,
    questionIds: selected.map((q) => q.id),
    title: `Weak-Pattern Recovery Sprint (${selected.length} Qs)`,
  };
}

export function scoreMockSession(
  session: MockSession,
  problemById: Map<string, Problem>,
): NonNullable<MockSession['results']> {
  const byFormat: NonNullable<MockSession['results']>['byFormat'] = {
    MCQ: { total: 0, attempted: 0, correct: 0, netMarks: 0, maxMarks: 0 },
    MSQ: { total: 0, attempted: 0, correct: 0, netMarks: 0, maxMarks: 0 },
    NAT: { total: 0, attempted: 0, correct: 0, netMarks: 0, maxMarks: 0 },
  };
  const patMap = new Map<string, { patternId: string; total: number; correct: number; attempted: number }>();

  let attempted = 0;
  let correct = 0;
  let wrong = 0;
  let rawMarks = 0;
  let netMarks = 0;
  let maxMarks = 0;

  for (const qid of session.config.questionIds) {
    const q = problemById.get(qid);
    if (!q) continue;
    maxMarks += q.marks;
    byFormat[q.format].total += 1;
    byFormat[q.format].maxMarks += q.marks;

    const pEntry = patMap.get(q.patternId) ?? { patternId: q.patternId, total: 0, correct: 0, attempted: 0 };
    pEntry.total += 1;

    const graded = evaluateResponse(q, session.responses[qid], session.config.negativeMarking);
    if (graded.attempted) {
      attempted += 1;
      byFormat[q.format].attempted += 1;
      pEntry.attempted += 1;
      if (graded.isCorrect) {
        correct += 1;
        rawMarks += q.marks;
        byFormat[q.format].correct += 1;
        pEntry.correct += 1;
      } else {
        wrong += 1;
      }
      netMarks += graded.marksAwarded;
      byFormat[q.format].netMarks += graded.marksAwarded;
    }
    patMap.set(q.patternId, pEntry);
  }

  return {
    totalQuestions: session.config.questionIds.length,
    attempted,
    correct,
    wrong,
    unattempted: session.config.questionIds.length - attempted,
    rawMarks,
    netMarks,
    maxMarks,
    penaltyMarks: rawMarks - netMarks,
    byFormat,
    byPattern: [...patMap.values()].sort((a, b) => a.patternId.localeCompare(b.patternId)),
  };
}
