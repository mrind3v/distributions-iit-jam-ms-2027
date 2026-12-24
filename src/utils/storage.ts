import type { MistakeEntry, MockSession, PersistedState } from '../types/trainer';

const STORAGE_KEY = 'jam-ms-2027-dist-trainer-v1';
const ACTIVE_MOCK_STORAGE_KEY = 'jam-ms-2027-active-mock-v1';

export function getDefaultState(defaultUnitId: string): PersistedState {
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  return {
    version: 1,
    activeUnitId: defaultUnitId,
    negativeMarking: true,
    theme: prefersDark ? 'dark' : 'light',
    attempts: {},
    bookmarks: [],
    mistakes: [],
    mockHistory: [],
  };
}

export function loadPersistedState(defaultUnitId: string): PersistedState {
  const fallback = getDefaultState(defaultUnitId);
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      version: 1,
      activeUnitId: typeof parsed.activeUnitId === 'string' ? parsed.activeUnitId : defaultUnitId,
      negativeMarking: typeof parsed.negativeMarking === 'boolean' ? parsed.negativeMarking : true,
      theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : fallback.theme,
      attempts: parsed.attempts && typeof parsed.attempts === 'object' ? parsed.attempts : {},
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      mockHistory: Array.isArray(parsed.mockHistory) ? parsed.mockHistory : [],
    };
  } catch {
    return fallback;
  }
}

export function savePersistedState(state: PersistedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadActiveMockSession(unitId: string): MockSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_MOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MockSession | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.unitId !== unitId) return null;
    if (!parsed.config || !Array.isArray(parsed.config.questionIds)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveMockSession(session: MockSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(ACTIVE_MOCK_STORAGE_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_MOCK_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore quota errors gracefully
  }
}

function downloadBlob(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportMistakesJson(mistakes: MistakeEntry[]): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    exam: 'IIT JAM MS 2027',
    count: mistakes.length,
    mistakes,
  };
  downloadBlob(
    JSON.stringify(payload, null, 2),
    `jam-ms-2027-mistake-log-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json;charset=utf-8',
  );
}

function escapeCsvCell(value: string): string {
  const needsQuote = /[",\n\r]/.test(value);
  const escaped = value.replace(/"/g, '""');
  return needsQuote ? `"${escaped}"` : escaped;
}

export function exportMistakesCsv(mistakes: MistakeEntry[]): void {
  const headers = [
    'Problem ID',
    'Unit',
    'Question',
    'Pattern',
    'Format',
    'Difficulty',
    'Reason',
    'Status',
    'Note',
    'Updated At',
  ];
  const rows = mistakes.map((m) =>
    [
      m.problemId,
      m.unitId,
      m.label,
      m.patternId,
      m.format,
      m.difficulty,
      m.reason,
      m.resolved ? 'Resolved' : 'Open',
      m.note,
      m.updatedAt,
    ]
      .map((cell) => escapeCsvCell(String(cell ?? '')))
      .join(','),
  );
  downloadBlob(
    [headers.join(','), ...rows].join('\n'),
    `jam-ms-2027-mistake-log-${new Date().toISOString().slice(0, 10)}.csv`,
    'text/csv;charset=utf-8',
  );
}
