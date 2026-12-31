import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Moon,
  NotebookPen,
  Play,
  ShieldCheck,
  Sun,
  Timer,
} from 'lucide-react';
import { DEFAULT_UNIT_ID, getUnitById, UNITS } from './data/registry';
import { QuestionCard } from './components/QuestionCard';
import { PracticeSidebar } from './components/PracticeSidebar';
import { SolutionDrawer } from './components/SolutionDrawer';
import { TimedMockView } from './components/TimedMockView';
import { MockBar } from './components/MockBar';
import { AnalyticsView } from './components/AnalyticsView';
import { MistakeLogView } from './components/MistakeLogView';
import {
  buildMockConfig,
  computePatternStats,
  emptyResponseFor,
  evaluateResponse,
  getWeakPatternIds,
  isResponseAttempted,
  scoreMockSession,
  toggleMsqOption,
} from './utils/grading';
import {
  loadActiveMockSession,
  loadPersistedState,
  saveActiveMockSession,
  savePersistedState,
} from './utils/storage';
import type {
  AppTab,
  AttemptRecord,
  MistakeEntry,
  MistakeReason,
  MockHistoryEntry,
  MockPreset,
  MockSession,
  OptionId,
  PersistedState,
  PracticeFilters,
  UserResponse,
} from './types/trainer';

const DEFAULT_FILTERS: PracticeFilters = {
  module: 'ALL',
  patternId: 'ALL',
  format: 'ALL',
  difficulty: 'ALL',
  status: 'ALL',
  hybridOnly: false,
  query: '',
};

export const App: React.FC = () => {
  const [persisted, setPersisted] = useState<PersistedState>(() =>
    loadPersistedState(DEFAULT_UNIT_ID),
  );
  const [tab, setTab] = useState<AppTab>('practice');
  const [filters, setFilters] = useState<PracticeFilters>(DEFAULT_FILTERS);
  const [draftResponses, setDraftResponses] = useState<Record<string, UserResponse>>({});
  const [activePracticeProblemId, setActivePracticeProblemId] = useState<string>('');
  const [activeMockProblemId, setActiveMockProblemId] = useState<string>('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mockSession, setMockSession] = useState<MockSession | null>(() => {
    const initialState = loadPersistedState(DEFAULT_UNIT_ID);
    return loadActiveMockSession(initialState.activeUnitId);
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const activeUnit = useMemo(
    () => getUnitById(persisted.activeUnitId),
    [persisted.activeUnitId],
  );

  const problemById = useMemo(
    () => new Map(activeUnit.problems.map((p) => [p.id, p])),
    [activeUnit.problems],
  );

  const patternById = useMemo(
    () => new Map(activeUnit.patterns.map((p) => [p.id, p])),
    [activeUnit.patterns],
  );

  const bookmarksSet = useMemo(
    () => new Set(persisted.bookmarks),
    [persisted.bookmarks],
  );

  const mistakeByProblemId = useMemo(() => {
    const map = new Map<string, MistakeEntry>();
    for (const m of persisted.mistakes) {
      map.set(m.problemId, m);
    }
    return map;
  }, [persisted.mistakes]);

  const patternStats = useMemo(
    () =>
      computePatternStats(
        activeUnit.patterns,
        activeUnit.problems,
        persisted.attempts,
        persisted.negativeMarking,
      ),
    [activeUnit.patterns, activeUnit.problems, persisted.attempts, persisted.negativeMarking],
  );

  const weakPatternIds = useMemo(
    () => getWeakPatternIds(patternStats),
    [patternStats],
  );

  const weakPatternSet = useMemo(
    () => new Set(weakPatternIds),
    [weakPatternIds],
  );

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.dataset.theme = persisted.theme;
  }, [persisted.theme]);

  // Persist user progress & mock history
  useEffect(() => {
    savePersistedState(persisted);
  }, [persisted]);

  // Persist active mock session so multi-hour full-set tests survive refreshes
  useEffect(() => {
    saveActiveMockSession(mockSession);
  }, [mockSession]);

  // Close drawer when switching top-level tabs
  useEffect(() => {
    setDrawerOpen(false);
  }, [tab]);

  // Untimed Practice filtered list
  const practiceFilteredProblems = useMemo(() => {
    const qText = filters.query.trim().toLowerCase();
    return activeUnit.problems.filter((p) => {
      if (filters.module !== 'ALL' && p.module !== filters.module) return false;
      if (filters.patternId !== 'ALL' && p.patternId !== filters.patternId) return false;
      if (filters.format !== 'ALL' && p.format !== filters.format) return false;
      if (filters.difficulty !== 'ALL' && p.difficulty !== filters.difficulty) return false;
      if (filters.hybridOnly && !p.isHybridTwist) return false;

      if (filters.status !== 'ALL') {
        const att = persisted.attempts[p.id];
        if (filters.status === 'UNATTEMPTED' && att) return false;
        if (filters.status === 'CORRECT' && (!att || !att.isCorrect)) return false;
        if (filters.status === 'WRONG' && (!att || att.isCorrect)) return false;
        if (filters.status === 'BOOKMARKED' && !bookmarksSet.has(p.id)) return false;
        if (filters.status === 'WEAK' && !weakPatternSet.has(p.patternId)) return false;
      }

      if (qText) {
        const patTitle = patternById.get(p.patternId)?.title ?? '';
        const haystack = `${p.label} ${p.patternId} ${p.format} ${p.difficulty} ${patTitle} ${p.statement}`.toLowerCase();
        if (!haystack.includes(qText)) return false;
      }
      return true;
    });
  }, [
    activeUnit.problems,
    filters,
    persisted.attempts,
    bookmarksSet,
    weakPatternSet,
    patternById,
  ]);

  // Active Mock problems list
  const mockProblems = useMemo(() => {
    if (!mockSession) return [];
    return mockSession.config.questionIds
      .map((id) => problemById.get(id))
      .filter((q): q is NonNullable<typeof q> => Boolean(q));
  }, [mockSession, problemById]);

  // Keep activePracticeProblemId inside practiceFilteredProblems
  useEffect(() => {
    if (practiceFilteredProblems.length === 0) return;
    if (!practiceFilteredProblems.some((q) => q.id === activePracticeProblemId)) {
      setActivePracticeProblemId(practiceFilteredProblems[0].id);
    }
  }, [practiceFilteredProblems, activePracticeProblemId]);

  // Keep activeMockProblemId inside mockProblems
  useEffect(() => {
    if (mockProblems.length === 0) return;
    if (!mockProblems.some((q) => q.id === activeMockProblemId)) {
      setActiveMockProblemId(mockProblems[0].id);
    }
  }, [mockProblems, activeMockProblemId]);

  const isMockTab = tab === 'mock';
  const isMockActiveInTab = isMockTab && Boolean(mockSession);
  const currentProblems = isMockActiveInTab ? mockProblems : practiceFilteredProblems;
  const currentActiveId = isMockActiveInTab ? activeMockProblemId : activePracticeProblemId;

  const setCurrentActiveId = useCallback(
    (id: string) => {
      if (isMockActiveInTab) setActiveMockProblemId(id);
      else setActivePracticeProblemId(id);
    },
    [isMockActiveInTab],
  );

  const currentProblem = useMemo(
    () =>
      currentProblems.find((q) => q.id === currentActiveId) ??
      currentProblems[0] ??
      null,
    [currentProblems, currentActiveId],
  );

  const currentIndex = currentProblem
    ? currentProblems.findIndex((q) => q.id === currentProblem.id)
    : -1;

  const currentResponse = useMemo(() => {
    if (!currentProblem) return emptyResponseFor('MCQ');
    if (isMockActiveInTab && mockSession) {
      return mockSession.responses[currentProblem.id] ?? emptyResponseFor(currentProblem.format);
    }
    return (
      draftResponses[currentProblem.id] ??
      persisted.attempts[currentProblem.id]?.response ??
      emptyResponseFor(currentProblem.format)
    );
  }, [currentProblem, isMockActiveInTab, mockSession, draftResponses, persisted.attempts]);

  // Submit mock helper
  const submitMock = useCallback(() => {
    setMockSession((prev) => {
      if (!prev || prev.submittedAt) return prev;
      const submitTs = Date.now();
      const effectiveEnd = prev.pausedAt ?? submitTs;
      const remainingAtSubmit = Math.max(0, Math.ceil((prev.endsAt - effectiveEnd) / 1000));
      const elapsedSec = Math.max(
        1,
        Math.min(prev.config.durationMin * 60, prev.config.durationMin * 60 - remainingAtSubmit),
      );
      const results = scoreMockSession(prev, problemById);
      const nextAttempts: Record<string, AttemptRecord> = {};
      const ts = new Date(submitTs).toISOString();

      for (const qid of prev.config.questionIds) {
        const q = problemById.get(qid);
        const resp = prev.responses[qid];
        if (!q || !isResponseAttempted(resp)) continue;
        const graded = evaluateResponse(q, resp, prev.config.negativeMarking);
        nextAttempts[qid] = {
          problemId: qid,
          response: resp,
          isCorrect: graded.isCorrect,
          marksAwarded: graded.marksAwarded,
          maxMarks: graded.maxMarks,
          negativeApplied: graded.negativeApplied,
          checkedAt: ts,
          attemptsCount: 1,
        };
      }

      const historyEntry: MockHistoryEntry = {
        id: prev.id,
        unitId: prev.unitId,
        preset: prev.config.preset,
        title: prev.title,
        completedAt: ts,
        durationMin: prev.config.durationMin,
        elapsedSec,
        totalQuestions: results.totalQuestions,
        attempted: results.attempted,
        correct: results.correct,
        wrong: results.wrong,
        netMarks: results.netMarks,
        maxMarks: results.maxMarks,
        negativeMarking: prev.config.negativeMarking,
      };

      setPersisted((old) => ({
        ...old,
        attempts: { ...old.attempts, ...nextAttempts },
        mockHistory: old.mockHistory.some((h) => h.id === historyEntry.id)
          ? old.mockHistory
          : [historyEntry, ...old.mockHistory].slice(0, 20),
      }));

      return { ...prev, pausedAt: undefined, submittedAt: submitTs, results };
    });
  }, [problemById]);

  // Live timer tick during active unpaused mock
  useEffect(() => {
    if (!mockSession || mockSession.submittedAt || mockSession.pausedAt) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (now >= mockSession.endsAt) {
        submitMock();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [mockSession, submitMock]);

  const handleTogglePauseMock = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setMockSession((prev) => {
      if (!prev || prev.submittedAt) return prev;
      if (prev.pausedAt) {
        const pausedDuration = Math.max(0, now - prev.pausedAt);
        return {
          ...prev,
          pausedAt: undefined,
          endsAt: prev.endsAt + pausedDuration,
        };
      }
      return { ...prev, pausedAt: now };
    });
  }, []);

  const handleResponseChange = useCallback(
    (next: UserResponse) => {
      if (!currentProblem) return;
      if (isMockActiveInTab && mockSession && !mockSession.submittedAt) {
        setMockSession((prev) =>
          prev ? { ...prev, responses: { ...prev.responses, [currentProblem.id]: next } } : prev,
        );
        return;
      }
      if (!isMockActiveInTab) {
        setDraftResponses((prev) => ({ ...prev, [currentProblem.id]: next }));
      }
    },
    [currentProblem, isMockActiveInTab, mockSession],
  );

  const handleClearResponse = () => {
    if (!currentProblem) return;
    handleResponseChange(emptyResponseFor(currentProblem.format));
  };

  const handleCheckAnswer = useCallback(() => {
    if (!currentProblem || isMockActiveInTab) return;
    const resp =
      draftResponses[currentProblem.id] ??
      persisted.attempts[currentProblem.id]?.response ??
      emptyResponseFor(currentProblem.format);
    if (!isResponseAttempted(resp)) return;

    const graded = evaluateResponse(currentProblem, resp, persisted.negativeMarking);
    setPersisted((prev) => {
      const prevCount = prev.attempts[currentProblem.id]?.attemptsCount ?? 0;
      return {
        ...prev,
        attempts: {
          ...prev.attempts,
          [currentProblem.id]: {
            problemId: currentProblem.id,
            response: resp,
            isCorrect: graded.isCorrect,
            marksAwarded: graded.marksAwarded,
            maxMarks: graded.maxMarks,
            negativeApplied: graded.negativeApplied,
            checkedAt: new Date().toISOString(),
            attemptsCount: prevCount + 1,
          },
        },
      };
    });
  }, [currentProblem, isMockActiveInTab, draftResponses, persisted.attempts, persisted.negativeMarking]);

  const handleToggleBookmark = useCallback(() => {
    if (!currentProblem) return;
    setPersisted((prev) => {
      const has = prev.bookmarks.includes(currentProblem.id);
      return {
        ...prev,
        bookmarks: has
          ? prev.bookmarks.filter((id) => id !== currentProblem.id)
          : [...prev.bookmarks, currentProblem.id],
      };
    });
  }, [currentProblem]);

  const handleToggleReview = useCallback(() => {
    if (!currentProblem || !mockSession || !isMockActiveInTab) return;
    setMockSession((prev) => {
      if (!prev) return prev;
      const has = prev.markedForReview.includes(currentProblem.id);
      return {
        ...prev,
        markedForReview: has
          ? prev.markedForReview.filter((id) => id !== currentProblem.id)
          : [...prev.markedForReview, currentProblem.id],
      };
    });
  }, [currentProblem, mockSession, isMockActiveInTab]);

  const handleSaveMistake = (reason: MistakeReason, note: string, resolved: boolean) => {
    if (!currentProblem) return;
    const now = new Date().toISOString();
    setPersisted((prev) => {
      const existing = prev.mistakes.find((m) => m.problemId === currentProblem.id);
      if (existing) {
        return {
          ...prev,
          mistakes: prev.mistakes.map((m) =>
            m.id === existing.id ? { ...m, reason, note, resolved, updatedAt: now } : m,
          ),
        };
      }
      const entry: MistakeEntry = {
        id: `${currentProblem.id}:${Date.now()}`,
        problemId: currentProblem.id,
        unitId: currentProblem.unitId,
        label: currentProblem.label,
        patternId: currentProblem.patternId,
        format: currentProblem.format,
        difficulty: currentProblem.difficulty,
        reason,
        note,
        resolved,
        createdAt: now,
        updatedAt: now,
      };
      return { ...prev, mistakes: [entry, ...prev.mistakes] };
    });
  };

  const handleDeleteMistake = (mistakeId: string) => {
    setPersisted((prev) => ({
      ...prev,
      mistakes: prev.mistakes.filter((m) => m.id !== mistakeId),
    }));
  };

  const handleToggleMistakeResolved = (mistakeId: string) => {
    const now = new Date().toISOString();
    setPersisted((prev) => ({
      ...prev,
      mistakes: prev.mistakes.map((m) =>
        m.id === mistakeId ? { ...m, resolved: !m.resolved, updatedAt: now } : m,
      ),
    }));
  };

  const handleStartMock = (
    preset: MockPreset,
    opts: {
      moduleId?: string;
      durationMin: number;
      negativeMarking: boolean;
      shuffle?: boolean;
    },
  ) => {
    const config = buildMockConfig(
      preset,
      activeUnit.problems,
      weakPatternIds,
      opts.negativeMarking,
      opts.moduleId,
      opts.durationMin,
      opts.shuffle ?? false,
    );
    const start = Date.now();
    setNowMs(start);
    setMockSession({
      id: `mock-${start}`,
      unitId: activeUnit.unitId,
      title: config.title,
      config,
      startedAt: start,
      endsAt: start + config.durationMin * 60_000,
      responses: {},
      markedForReview: [],
    });
    setActiveMockProblemId(config.questionIds[0] ?? '');
    setDrawerOpen(false);
    setTab('mock');
  };

  const handleExitMock = () => {
    if (mockSession && !mockSession.submittedAt) {
      const ok = window.confirm(
        'Exit and discard this in-progress timed mock? Your answers will not be submitted.',
      );
      if (!ok) return;
    }
    setMockSession(null);
    setDrawerOpen(false);
  };

  const handleJumpToFirstMissed = () => {
    if (!mockSession) return;
    const missedId = mockSession.config.questionIds.find((qid) => {
      const q = problemById.get(qid);
      if (!q) return false;
      const graded = evaluateResponse(q, mockSession.responses[qid], mockSession.config.negativeMarking);
      return graded.attempted && !graded.isCorrect;
    });
    if (missedId) setActiveMockProblemId(missedId);
  };

  const handlePracticePattern = (patternId: string) => {
    setFilters({ ...DEFAULT_FILTERS, patternId });
    setTab('practice');
  };

  const handleLaunchWeakQueue = () => {
    setFilters({ ...DEFAULT_FILTERS, status: 'WEAK' });
    setTab('practice');
  };

  const handleClearMockHistory = () => {
    if (!window.confirm('Clear all saved timed mock history records in this browser?')) return;
    setPersisted((prev) => ({ ...prev, mockHistory: [] }));
  };

  const handleResetProgress = () => {
    if (
      !window.confirm(
        'Reset all saved attempts, bookmarks, mock history, and mistake log entries for this browser?',
      )
    ) {
      return;
    }
    setDraftResponses({});
    setMockSession(null);
    setPersisted((prev) => ({
      ...prev,
      attempts: {},
      bookmarks: [],
      mistakes: [],
      mockHistory: [],
    }));
  };

  // Keyboard shortcuts in Practice view and active unpaused Mock view
  useEffect(() => {
    const canHandleShortcuts =
      tab === 'practice' || (tab === 'mock' && Boolean(mockSession) && !mockSession?.pausedAt);
    if (!canHandleShortcuts) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      if (tag === 'INPUT') {
        const inputType = (target as HTMLInputElement).type;
        if (inputType !== 'radio' && inputType !== 'checkbox') return;
      }

      if (e.key === 's' || e.key === 'S') {
        if (currentProblem && (!isMockActiveInTab || Boolean(mockSession?.submittedAt))) {
          e.preventDefault();
          setDrawerOpen((open) => !open);
        }
        return;
      }

      if (drawerOpen) return;

      const keyToOption: Record<string, OptionId> = {
        '1': 'A',
        '2': 'B',
        '3': 'C',
        '4': 'D',
      };
      const optId = keyToOption[e.key];
      if (optId && currentProblem && !(isMockActiveInTab && mockSession?.submittedAt)) {
        if (currentProblem.options.some((o) => o.id === optId)) {
          if (currentProblem.format === 'MCQ') {
            e.preventDefault();
            handleResponseChange({ kind: 'MCQ', selected: optId });
            return;
          }
          if (currentProblem.format === 'MSQ') {
            e.preventDefault();
            const cur = currentResponse.kind === 'MSQ' ? currentResponse.selected : [];
            handleResponseChange({ kind: 'MSQ', selected: toggleMsqOption(cur, optId) });
            return;
          }
        }
      }

      if (
        (e.key === 'p' || e.key === 'P' || e.key === 'ArrowLeft') &&
        currentIndex > 0
      ) {
        e.preventDefault();
        setCurrentActiveId(currentProblems[currentIndex - 1].id);
      } else if (
        (e.key === 'n' || e.key === 'N' || e.key === 'ArrowRight') &&
        currentIndex >= 0 &&
        currentIndex < currentProblems.length - 1
      ) {
        e.preventDefault();
        setCurrentActiveId(currentProblems[currentIndex + 1].id);
      } else if (e.key === 'f' || e.key === 'F') {
        if (isMockActiveInTab && mockSession && !mockSession.submittedAt) {
          e.preventDefault();
          handleToggleReview();
        } else if (!isMockActiveInTab) {
          e.preventDefault();
          handleToggleBookmark();
        }
      } else if (e.key === 'Enter' && !isMockActiveInTab && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        handleCheckAnswer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    tab,
    drawerOpen,
    isMockActiveInTab,
    currentIndex,
    currentProblems,
    currentProblem,
    currentResponse,
    mockSession,
    setCurrentActiveId,
    handleResponseChange,
    handleToggleBookmark,
    handleToggleReview,
    handleCheckAnswer,
  ]);

  const activePattern = currentProblem ? patternById.get(currentProblem.patternId) : null;
  const effectiveNowMs = mockSession?.pausedAt ?? nowMs;
  const remainingSec = mockSession
    ? Math.max(0, Math.ceil((mockSession.endsAt - effectiveNowMs) / 1000))
    : 0;
  const mockAnsweredCount = mockSession
    ? mockSession.config.questionIds.filter((id) => isResponseAttempted(mockSession.responses[id])).length
    : 0;
  const hasRunningMock = Boolean(mockSession && !mockSession.submittedAt);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="app-header">
        <div className="brand-block">
          <div className="brand-badge" aria-hidden="true">
            MS27
          </div>
          <div>
            <h1 className="app-title">{activeUnit.shortTitle}</h1>
            <p className="app-subtitle">
              <ShieldCheck size={13} aria-hidden="true" />
              <span>
                {activeUnit.exam} · {activeUnit.syllabusSections} · {activeUnit.problems.length} PYQ-Style Qs
              </span>
            </p>
          </div>
        </div>

        <nav className="app-nav" aria-label="Primary views">
          <button
            type="button"
            className={`nav-tab ${tab === 'practice' ? 'nav-tab-active' : ''}`}
            aria-current={tab === 'practice' ? 'page' : undefined}
            onClick={() => setTab('practice')}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Practice</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'mock' ? 'nav-tab-active' : ''}`}
            aria-current={tab === 'mock' ? 'page' : undefined}
            onClick={() => setTab('mock')}
          >
            <Timer size={15} aria-hidden="true" />
            <span>Timed Mock</span>
            {hasRunningMock ? (
              <span
                className="mock-live-badge"
                aria-label={mockSession?.pausedAt ? 'Paused' : 'In progress'}
              >
                {mockSession?.pausedAt ? 'Paused' : 'Live'}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'analytics' ? 'nav-tab-active' : ''}`}
            aria-current={tab === 'analytics' ? 'page' : undefined}
            onClick={() => setTab('analytics')}
          >
            <BarChart3 size={15} aria-hidden="true" />
            <span>Analytics</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'mistakes' ? 'nav-tab-active' : ''}`}
            aria-current={tab === 'mistakes' ? 'page' : undefined}
            onClick={() => setTab('mistakes')}
          >
            <NotebookPen size={15} aria-hidden="true" />
            <span>Mistakes ({persisted.mistakes.filter((m) => !m.resolved).length})</span>
          </button>
        </nav>

        <div className="header-controls">
          {UNITS.length > 1 ? (
            <label className="unit-select-wrap">
              <span className="visually-hidden">Select unit</span>
              <select
                value={activeUnit.unitId}
                onChange={(e) => {
                  setMockSession(null);
                  setFilters(DEFAULT_FILTERS);
                  setPersisted((prev) => ({ ...prev, activeUnitId: e.target.value }));
                }}
              >
                {UNITS.map((u) => (
                  <option key={u.unitId} value={u.unitId}>
                    {u.shortTitle}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="neg-toggle" title="Toggle JAM MS negative marking (−1/3 for 1m MCQ, −2/3 for 2m MCQ)">
            <input
              type="checkbox"
              checked={persisted.negativeMarking}
              onChange={(e) =>
                setPersisted((prev) => ({ ...prev, negativeMarking: e.target.checked }))
              }
            />
            <span>−ve Mark</span>
          </label>

          <button
            type="button"
            className="btn btn-icon"
            aria-label={`Switch to ${persisted.theme === 'dark' ? 'light' : 'dark'} theme`}
            onClick={() =>
              setPersisted((prev) => ({
                ...prev,
                theme: prev.theme === 'dark' ? 'light' : 'dark',
              }))
            }
          >
            {persisted.theme === 'dark' ? (
              <Sun size={17} aria-hidden="true" />
            ) : (
              <Moon size={17} aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <main id="main-content" className="app-main" tabIndex={-1}>
        {tab === 'practice' ? (
          <>
            {hasRunningMock ? (
              <div className="mock-bg-banner" role="status">
                <span>
                  <Timer size={15} aria-hidden="true" />{' '}
                  <strong>{mockSession?.title}</strong> is{' '}
                  {mockSession?.pausedAt ? 'paused' : 'still running'} ({mockAnsweredCount} /{' '}
                  {mockSession?.config.questionIds.length} answered).
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setTab('mock')}
                >
                  Return to Timed Mock
                </button>
              </div>
            ) : null}

            <div className="practice-layout">
              <PracticeSidebar
                modules={activeUnit.modules}
                patterns={activeUnit.patterns}
                filteredProblems={practiceFilteredProblems}
                activeProblemId={currentProblem?.id ?? ''}
                filters={filters}
                attempts={persisted.attempts}
                bookmarks={bookmarksSet}
                weakPatternCount={weakPatternIds.length}
                mockSession={null}
                onFiltersChange={setFilters}
                onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                onSelectProblem={(id) => setActivePracticeProblemId(id)}
              />

              <section className="practice-stage" aria-label="Active problem">
                {currentProblem && activePattern ? (
                  <QuestionCard
                    problem={currentProblem}
                    patternTitle={activePattern.title}
                    position={currentIndex + 1}
                    totalFiltered={practiceFilteredProblems.length}
                    response={currentResponse}
                    attempt={persisted.attempts[currentProblem.id]}
                    isBookmarked={bookmarksSet.has(currentProblem.id)}
                    hasMistake={mistakeByProblemId.has(currentProblem.id)}
                    negativeMarking={persisted.negativeMarking}
                    mockMode={false}
                    mockSubmitted={false}
                    markedForReview={false}
                    onResponseChange={handleResponseChange}
                    onClearResponse={handleClearResponse}
                    onCheckAnswer={handleCheckAnswer}
                    onOpenDrawer={() => setDrawerOpen(true)}
                    onToggleBookmark={handleToggleBookmark}
                    onToggleReview={handleToggleReview}
                    onPrev={() => {
                      if (currentIndex > 0) {
                        setActivePracticeProblemId(practiceFilteredProblems[currentIndex - 1].id);
                      }
                    }}
                    onNext={() => {
                      if (currentIndex < practiceFilteredProblems.length - 1) {
                        setActivePracticeProblemId(practiceFilteredProblems[currentIndex + 1].id);
                      }
                    }}
                    hasPrev={currentIndex > 0}
                    hasNext={currentIndex >= 0 && currentIndex < practiceFilteredProblems.length - 1}
                  />
                ) : (
                  <div className="card-surface empty-state">
                    <h2>No matching problems</h2>
                    <p className="muted-note">Adjust or reset your filters to view problems.</p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setFilters(DEFAULT_FILTERS)}
                    >
                      Reset Filters
                    </button>
                  </div>
                )}
              </section>
            </div>
          </>
        ) : null}

        {tab === 'mock' ? (
          mockSession ? (
            <>
              <MockBar
                session={mockSession}
                remainingSec={remainingSec}
                answeredCount={mockAnsweredCount}
                markedCount={mockSession.markedForReview.length}
                isPaused={Boolean(mockSession.pausedAt)}
                onTogglePause={handleTogglePauseMock}
                onSubmitMock={submitMock}
                onStartNewMock={() => {
                  setMockSession(null);
                  setDrawerOpen(false);
                }}
                onExitMock={handleExitMock}
                onJumpToFirstMissed={handleJumpToFirstMissed}
              />

              <div className="practice-layout">
                <PracticeSidebar
                  modules={activeUnit.modules}
                  patterns={activeUnit.patterns}
                  filteredProblems={mockProblems}
                  activeProblemId={currentProblem?.id ?? ''}
                  filters={filters}
                  attempts={persisted.attempts}
                  bookmarks={bookmarksSet}
                  weakPatternCount={weakPatternIds.length}
                  mockSession={mockSession}
                  onFiltersChange={setFilters}
                  onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                  onSelectProblem={(id) => setActiveMockProblemId(id)}
                />

                <section className="practice-stage" aria-label="Timed mock question">
                  {mockSession.pausedAt ? (
                    <div className="card-surface mock-paused-card">
                      <Timer size={32} aria-hidden="true" />
                      <h2>Test Paused</h2>
                      <p className="muted-note">
                        Your timer and answers ({mockAnsweredCount} / {mockProblems.length} answered) are safely saved locally. Resume when you are ready to continue.
                      </p>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleTogglePauseMock}
                      >
                        <Play size={16} aria-hidden="true" />
                        <span>Resume Test</span>
                      </button>
                    </div>
                  ) : currentProblem && activePattern ? (
                    <QuestionCard
                      problem={currentProblem}
                      patternTitle={activePattern.title}
                      position={currentIndex + 1}
                      totalFiltered={mockProblems.length}
                      response={currentResponse}
                      attempt={persisted.attempts[currentProblem.id]}
                      isBookmarked={bookmarksSet.has(currentProblem.id)}
                      hasMistake={mistakeByProblemId.has(currentProblem.id)}
                      negativeMarking={mockSession.config.negativeMarking}
                      mockMode={true}
                      mockSubmitted={Boolean(mockSession.submittedAt)}
                      markedForReview={mockSession.markedForReview.includes(currentProblem.id)}
                      onResponseChange={handleResponseChange}
                      onClearResponse={handleClearResponse}
                      onCheckAnswer={handleCheckAnswer}
                      onOpenDrawer={() => setDrawerOpen(true)}
                      onToggleBookmark={handleToggleBookmark}
                      onToggleReview={handleToggleReview}
                      onPrev={() => {
                        if (currentIndex > 0) {
                          setActiveMockProblemId(mockProblems[currentIndex - 1].id);
                        }
                      }}
                      onNext={() => {
                        if (currentIndex < mockProblems.length - 1) {
                          setActiveMockProblemId(mockProblems[currentIndex + 1].id);
                        }
                      }}
                      hasPrev={currentIndex > 0}
                      hasNext={currentIndex >= 0 && currentIndex < mockProblems.length - 1}
                    />
                  ) : null}
                </section>
              </div>
            </>
          ) : (
            <TimedMockView
              unitTitle={activeUnit.shortTitle}
              problems={activeUnit.problems}
              modules={activeUnit.modules}
              weakPatternCount={weakPatternIds.length}
              defaultNegativeMarking={persisted.negativeMarking}
              history={persisted.mockHistory.filter((h) => h.unitId === activeUnit.unitId)}
              onStart={handleStartMock}
              onClearHistory={handleClearMockHistory}
            />
          )
        ) : null}

        {tab === 'analytics' ? (
          <AnalyticsView
            modules={activeUnit.modules}
            problems={activeUnit.problems}
            patternStats={patternStats}
            attempts={persisted.attempts}
            negativeMarking={persisted.negativeMarking}
            onPracticePattern={handlePracticePattern}
            onLaunchWeakQueue={handleLaunchWeakQueue}
            onResetProgress={handleResetProgress}
          />
        ) : null}

        {tab === 'mistakes' ? (
          <MistakeLogView
            mistakes={persisted.mistakes}
            onJumpToProblem={(problemId) => {
              setFilters(DEFAULT_FILTERS);
              setActivePracticeProblemId(problemId);
              setTab('practice');
            }}
            onToggleResolved={handleToggleMistakeResolved}
            onDeleteMistake={handleDeleteMistake}
          />
        ) : null}
      </main>

      <footer className="app-footer">
        <p>
          IIT JAM MS 2027 Practice Trainer · Strict Sections 5–8 (CI &amp; out-of-unit items excluded) · Multi-unit schema ready · Progress saved locally.
        </p>
      </footer>

      {currentProblem && activePattern ? (
        <SolutionDrawer
          open={drawerOpen}
          problem={currentProblem}
          pattern={activePattern}
          attempt={persisted.attempts[currentProblem.id]}
          mistake={mistakeByProblemId.get(currentProblem.id)}
          onClose={() => setDrawerOpen(false)}
          onSaveMistake={handleSaveMistake}
          onDeleteMistake={handleDeleteMistake}
        />
      ) : null}
    </div>
  );
};

export default App;
