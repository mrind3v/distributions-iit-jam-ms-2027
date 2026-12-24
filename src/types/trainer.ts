export type QuestionFormat = 'MCQ' | 'MSQ' | 'NAT';
export type DifficultyLevel = 'Core' | 'Exam-Standard' | 'Trap-Heavy';
export type OptionId = 'A' | 'B' | 'C' | 'D';

export interface QuestionOption {
  id: OptionId;
  text: string;
}

export interface McqAnswer {
  kind: 'MCQ';
  correct: OptionId;
}

export interface MsqAnswer {
  kind: 'MSQ';
  correct: OptionId[];
}

export interface NatAnswer {
  kind: 'NAT';
  value: number;
  tol: number;
  min: number;
  max: number;
  display: string;
  isExact: boolean;
}

export type ProblemAnswer = McqAnswer | MsqAnswer | NatAnswer;

export interface ModuleMeta {
  id: string;
  title: string;
  patternRange: string;
  questionRange: string;
}

export interface PatternMeta {
  id: string;
  module: string;
  title: string;
  gapFlag: string | null;
  shortNotesRefs: string;
  pyqRefs: string;
  traps: string;
  spotItFast: string;
}

export interface Problem {
  id: string;
  unitId: string;
  number: number;
  label: string;
  module: string;
  patternId: string;
  format: QuestionFormat;
  difficulty: DifficultyLevel;
  marks: number;
  targetTimeMin: number;
  isHybridTwist: boolean;
  syllabusTag: string;
  statement: string;
  options: QuestionOption[];
  answer: ProblemAnswer;
  solutionSteps: string[];
  commonMistake: string;
  spotItFast: string;
  trapNote: string;
}

export interface UnitDataset {
  schemaVersion: string;
  unitId: string;
  title: string;
  shortTitle: string;
  exam: string;
  syllabusSections: string;
  description: string;
  sourceFile: string;
  modules: ModuleMeta[];
  patterns: PatternMeta[];
  problems: Problem[];
}

export type UserResponse =
  | { kind: 'MCQ'; selected: OptionId | null }
  | { kind: 'MSQ'; selected: OptionId[] }
  | { kind: 'NAT'; raw: string };

export interface AttemptRecord {
  problemId: string;
  response: UserResponse;
  isCorrect: boolean;
  marksAwarded: number;
  maxMarks: number;
  negativeApplied: boolean;
  checkedAt: string;
  attemptsCount: number;
}

export type MistakeReason =
  | 'Conceptual gap'
  | 'Parameterization trap'
  | 'Boundary / edge case'
  | 'Algebra / sign slip'
  | 'Misread question'
  | 'Time pressure';

export interface MistakeEntry {
  id: string;
  problemId: string;
  unitId: string;
  label: string;
  patternId: string;
  format: QuestionFormat;
  difficulty: DifficultyLevel;
  reason: MistakeReason;
  note: string;
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
}

export type FilterStatus = 'ALL' | 'UNATTEMPTED' | 'CORRECT' | 'WRONG' | 'BOOKMARKED' | 'WEAK';

export interface PracticeFilters {
  module: string;
  patternId: string;
  format: 'ALL' | QuestionFormat;
  difficulty: 'ALL' | DifficultyLevel;
  status: FilterStatus;
  hybridOnly: boolean;
  query: string;
}

export type MockPreset = 'ENTIRE_SET' | 'FULL_60' | 'QUICK_30' | 'MODULE' | 'WEAK_PATTERNS';

export interface MockConfig {
  preset: MockPreset;
  moduleId?: string;
  durationMin: number;
  negativeMarking: boolean;
  questionIds: string[];
  title: string;
  shuffle?: boolean;
}

export interface MockHistoryEntry {
  id: string;
  unitId: string;
  preset: MockPreset;
  title: string;
  completedAt: string;
  durationMin: number;
  elapsedSec: number;
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  netMarks: number;
  maxMarks: number;
  negativeMarking: boolean;
}

export interface MockSession {
  id: string;
  unitId: string;
  title: string;
  config: MockConfig;
  startedAt: number;
  endsAt: number;
  pausedAt?: number;
  responses: Record<string, UserResponse>;
  markedForReview: string[];
  submittedAt?: number;
  results?: {
    totalQuestions: number;
    attempted: number;
    correct: number;
    wrong: number;
    unattempted: number;
    rawMarks: number;
    netMarks: number;
    maxMarks: number;
    penaltyMarks: number;
    byFormat: Record<QuestionFormat, { total: number; attempted: number; correct: number; netMarks: number; maxMarks: number }>;
    byPattern: Array<{ patternId: string; total: number; correct: number; attempted: number }>;
  };
}

export type AppTab = 'practice' | 'mock' | 'analytics' | 'mistakes';
export type ThemeMode = 'light' | 'dark';

export interface PersistedState {
  version: number;
  activeUnitId: string;
  negativeMarking: boolean;
  theme: ThemeMode;
  attempts: Record<string, AttemptRecord>;
  bookmarks: string[];
  mistakes: MistakeEntry[];
  mockHistory: MockHistoryEntry[];
}
