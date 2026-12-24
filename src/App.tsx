import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Moon,
  NotebookPen,
  ShieldCheck,
  Sun,
  Timer,
} from 'lucide-react';
import { DEFAULT_UNIT_ID, getUnitById, UNITS } from './data/registry';
import { QuestionCard } from './components/QuestionCard';
import { PracticeSidebar } from './components/PracticeSidebar';
import { SolutionDrawer } from './components/SolutionDrawer';
import { MockSetupDialog } from './components/MockSetupDialog';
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
} from './utils/grading';
import { loadPersistedState, savePersistedState } from './utils/storage';
import type {
  AppTab,
  AttemptRecord,
  MistakeEntry,
  MistakeReason,
  MockPreset,
  MockSession,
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
  const [activeProblemId, setActiveProblemId] = useState<string>('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mockDialogOpen, setMockDialogOpen] = useState(false);
  const [mockSession, setMockSession] = useState<MockSession | null>(null);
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

  // Persist state
  useEffect(() => {
    savePersistedState(persisted);
  }, [persisted]);

  // Filtered problems list (or active mock list)
  const filteredProblems = useMemo(() => {
    if (mockSession) {
      return mockSession.config.questionIds
        .map((id) => problemById.get(id))
        .filter((q): q is NonNullable<typeof q> => Boolean(q));
    }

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
    mockSession,
    problemById,
    activeUnit.problems,
    filters,
    persisted.attempts,
    bookmarksSet,
    weakPatternSet,
    patternById,
  ]);

  // Ensure activeProblemId stays inside filteredProblems
  useEffect(() => {
    if (filteredProblems.length === 0) return;
    if (!filteredProblems.some((q) => q.id === activeProblemId)) {
      setActiveProblemId(filteredProblems[0].id);
    }
  }, [filteredProblems, activeProblemId]);

  const activeProblem = useMemo(
    () =>
      filteredProblems.find((q) => q.id === activeProblemId) ??
      filteredProblems[0] ??
      null,
    [filteredProblems, activeProblemId],
  );

  const activeIndex = activeProblem
    ? filteredProblems.findIndex((q) => q.id === activeProblem.id)
    : -1;

  const activeResponse = useMemo(() => {
    if (!activeProblem) return emptyResponseFor('MCQ');
    if (mockSession) {
      return mockSession.responses[activeProblem.id] ?? emptyResponseFor(activeProblem.format);
    }
    return (
      draftResponses[activeProblem.id] ??
      persisted.attempts[activeProblem.id]?.response ??
      emptyResponseFor(activeProblem.format)
    );
  }, [activeProblem, mockSession, draftResponses, persisted.attempts]);

  // Submit mock helper
  const submitMock = useCallback(() => {
    setMockSession((prev) => {
      if (!prev || prev.submittedAt) return prev;
      const results = scoreMockSession(prev, problemById);
      const nextAttempts: Record<string, AttemptRecord> = {};
      const ts = new Date().toISOString();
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
      setPersisted((old) => ({
        ...old,
        attempts: { ...old.attempts, ...nextAttempts },
      }));
      return { ...prev, submittedAt: Date.now(), results };
    });
  }, [problemById]);

  // Live timer tick during active mock
  useEffect(() => {
    if (!mockSession || mockSession.submittedAt) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (now >= mockSession.endsAt) {
        submitMock();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [mockSession, submitMock]);

  const handleResponseChange = (next: UserResponse) => {
    if (!activeProblem) return;
    if (mockSession && !mockSession.submittedAt) {
      setMockSession((prev) =>
        prev ? { ...prev, responses: { ...prev.responses, [activeProblem.id]: next } } : prev,
      );
      return;
    }
    setDraftResponses((prev) => ({ ...prev, [activeProblem.id]: next }));
  };

  const handleClearResponse = () => {
    if (!activeProblem) return;
    handleResponseChange(emptyResponseFor(activeProblem.format));
  };

  const handleCheckAnswer = useCallback(() => {
    if (!activeProblem || mockSession) return;
    const resp =
      draftResponses[activeProblem.id] ??
      persisted.attempts[activeProblem.id]?.response ??
      emptyResponseFor(activeProblem.format);
    if (!isResponseAttempted(resp)) return;

    const graded = evaluateResponse(activeProblem, resp, persisted.negativeMarking);
    setPersisted((prev) => {
      const prevCount = prev.attempts[activeProblem.id]?.attemptsCount ?? 0;
      return {
        ...prev,
        attempts: {
          ...prev.attempts,
          [activeProblem.id]: {
            problemId: activeProblem.id,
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
  }, [activeProblem, mockSession, draftResponses, persisted.attempts, persisted.negativeMarking]);

  const handleToggleBookmark = useCallback(() => {
    if (!activeProblem) return;
    setPersisted((prev) => {
      const has = prev.bookmarks.includes(activeProblem.id);
      return {
        ...prev,
        bookmarks: has
          ? prev.bookmarks.filter((id) => id !== activeProblem.id)
          : [...prev.bookmarks, activeProblem.id],
      };
    });
  }, [activeProblem]);

  const handleToggleReview = useCallback(() => {
    if (!activeProblem || !mockSession) return;
    setMockSession((prev) => {
      if (!prev) return prev;
      const has = prev.markedForReview.includes(activeProblem.id);
      return {
        ...prev,
        markedForReview: has
          ? prev.markedForReview.filter((id) => id !== activeProblem.id)
          : [...prev.markedForReview, activeProblem.id],
      };
    });
  }, [activeProblem, mockSession]);

  const handleSaveMistake = (reason: MistakeReason, note: string, resolved: boolean) => {
    if (!activeProblem) return;
    const now = new Date().toISOString();
    setPersisted((prev) => {
      const existing = prev.mistakes.find((m) => m.problemId === activeProblem.id);
      if (existing) {
        return {
          ...prev,
          mistakes: prev.mistakes.map((m) =>
            m.id === existing.id ? { ...m, reason, note, resolved, updatedAt: now } : m,
          ),
        };
      }
      const entry: MistakeEntry = {
        id: `${activeProblem.id}:${Date.now()}`,
        problemId: activeProblem.id,
        unitId: activeProblem.unitId,
        label: activeProblem.label,
        patternId: activeProblem.patternId,
        format: activeProblem.format,
        difficulty: activeProblem.difficulty,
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
    moduleId: string,
    durationMin: number,
    negativeMarking: boolean,
  ) => {
    const config = buildMockConfig(
      preset,
      activeUnit.problems,
      weakPatternIds,
      negativeMarking,
      moduleId,
      durationMin,
    );
    const start = Date.now();
    setNowMs(start);
    setMockSession({
      id: `mock-${start}`,
      title: config.title,
      config,
      startedAt: start,
      endsAt: start + config.durationMin * 60_000,
      responses: {},
      markedForReview: [],
    });
    setActiveProblemId(config.questionIds[0] ?? '');
    setMockDialogOpen(false);
    setDrawerOpen(false);
    setTab('practice');
  };

  const handleJumpToFirstMissed = () => {
    if (!mockSession) return;
    const missedId = mockSession.config.questionIds.find((qid) => {
      const q = problemById.get(qid);
      if (!q) return false;
      const graded = evaluateResponse(q, mockSession.responses[qid], mockSession.config.negativeMarking);
      return graded.attempted && !graded.isCorrect;
    });
    if (missedId) setActiveProblemId(missedId);
  };

  const handlePracticePattern = (patternId: string) => {
    setMockSession(null);
    setFilters({ ...DEFAULT_FILTERS, patternId });
    setTab('practice');
  };

  const handleLaunchWeakQueue = () => {
    setMockSession(null);
    setFilters({ ...DEFAULT_FILTERS, status: 'WEAK' });
    setTab('practice');
  };

  const handleResetProgress = () => {
    if (!window.confirm('Reset all saved attempts, bookmarks, and mistake log entries for this browser?')) {
      return;
    }
    setDraftResponses({});
    setMockSession(null);
    setPersisted((prev) => ({
      ...prev,
      attempts: {},
      bookmarks: [],
      mistakes: [],
    }));
  };

  // Keyboard shortcuts in Practice view
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tab !== 'practice' || mockDialogOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      if (tag === 'INPUT') {
        const inputType = (target as HTMLInputElement).type;
        if (inputType !== 'radio' && inputType !== 'checkbox') return;
      }

      if (e.key === 's' || e.key === 'S') {
        if (activeProblem && (!mockSession || Boolean(mockSession.submittedAt))) {
          e.preventDefault();
          setDrawerOpen((open) => !open);
        }
        return;
      }

      if (drawerOpen) return;

      if (
        (e.key === 'p' || e.key === 'P' || e.key === 'ArrowLeft') &&
        activeIndex > 0
      ) {
        e.preventDefault();
        setActiveProblemId(filteredProblems[activeIndex - 1].id);
      } else if (
        (e.key === 'n' || e.key === 'N' || e.key === 'ArrowRight') &&
        activeIndex >= 0 &&
        activeIndex < filteredProblems.length - 1
      ) {
        e.preventDefault();
        setActiveProblemId(filteredProblems[activeIndex + 1].id);
      } else if (e.key === 'f' || e.key === 'F') {
        if (mockSession && !mockSession.submittedAt) {
          e.preventDefault();
          handleToggleReview();
        } else if (!mockSession) {
          e.preventDefault();
          handleToggleBookmark();
        }
      } else if (e.key === 'Enter' && !mockSession && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        handleCheckAnswer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    tab,
    drawerOpen,
    mockDialogOpen,
    activeIndex,
    filteredProblems,
    activeProblem,
    mockSession,
    handleToggleBookmark,
    handleToggleReview,
    handleCheckAnswer,
  ]);

  const activePattern = activeProblem ? patternById.get(activeProblem.patternId) : null;
  const remainingSec = mockSession ? Math.max(0, Math.ceil((mockSession.endsAt - nowMs) / 1000)) : 0;
  const mockAnsweredCount = mockSession
    ? mockSession.config.questionIds.filter((id) => isResponseAttempted(mockSession.responses[id])).length
    : 0;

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
            className="btn btn-primary btn-sm"
            onClick={() => setMockDialogOpen(true)}
          >
            <Timer size={15} aria-hidden="true" />
            <span>Timed Mock</span>
          </button>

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
            {mockSession ? (
              <MockBar
                session={mockSession}
                remainingSec={remainingSec}
                answeredCount={mockAnsweredCount}
                onSubmitMock={submitMock}
                onExitMock={() => setMockSession(null)}
                onJumpToFirstMissed={handleJumpToFirstMissed}
              />
            ) : null}

            <div className="practice-layout">
              <PracticeSidebar
                modules={activeUnit.modules}
                patterns={activeUnit.patterns}
                filteredProblems={filteredProblems}
                activeProblemId={activeProblem?.id ?? ''}
                filters={filters}
                attempts={persisted.attempts}
                bookmarks={bookmarksSet}
                weakPatternCount={weakPatternIds.length}
                mockSession={mockSession}
                onFiltersChange={setFilters}
                onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                onSelectProblem={(id) => setActiveProblemId(id)}
              />

              <section className="practice-stage" aria-label="Active problem">
                {activeProblem && activePattern ? (
                  <QuestionCard
                    problem={activeProblem}
                    patternTitle={activePattern.title}
                    position={activeIndex + 1}
                    totalFiltered={filteredProblems.length}
                    response={activeResponse}
                    attempt={persisted.attempts[activeProblem.id]}
                    isBookmarked={bookmarksSet.has(activeProblem.id)}
                    hasMistake={mistakeByProblemId.has(activeProblem.id)}
                    negativeMarking={mockSession ? mockSession.config.negativeMarking : persisted.negativeMarking}
                    mockMode={Boolean(mockSession)}
                    mockSubmitted={Boolean(mockSession?.submittedAt)}
                    markedForReview={Boolean(mockSession?.markedForReview.includes(activeProblem.id))}
                    onResponseChange={handleResponseChange}
                    onClearResponse={handleClearResponse}
                    onCheckAnswer={handleCheckAnswer}
                    onOpenDrawer={() => setDrawerOpen(true)}
                    onToggleBookmark={handleToggleBookmark}
                    onToggleReview={handleToggleReview}
                    onPrev={() => {
                      if (activeIndex > 0) setActiveProblemId(filteredProblems[activeIndex - 1].id);
                    }}
                    onNext={() => {
                      if (activeIndex < filteredProblems.length - 1) {
                        setActiveProblemId(filteredProblems[activeIndex + 1].id);
                      }
                    }}
                    hasPrev={activeIndex > 0}
                    hasNext={activeIndex >= 0 && activeIndex < filteredProblems.length - 1}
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
              setMockSession(null);
              setFilters(DEFAULT_FILTERS);
              setActiveProblemId(problemId);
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

      {activeProblem && activePattern ? (
        <SolutionDrawer
          open={drawerOpen}
          problem={activeProblem}
          pattern={activePattern}
          attempt={persisted.attempts[activeProblem.id]}
          mistake={mistakeByProblemId.get(activeProblem.id)}
          onClose={() => setDrawerOpen(false)}
          onSaveMistake={handleSaveMistake}
          onDeleteMistake={handleDeleteMistake}
        />
      ) : null}

      <MockSetupDialog
        open={mockDialogOpen}
        modules={activeUnit.modules}
        weakPatternCount={weakPatternIds.length}
        defaultNegativeMarking={persisted.negativeMarking}
        onClose={() => setMockDialogOpen(false)}
        onStart={handleStartMock}
      />
    </div>
  );
};

export default App;
