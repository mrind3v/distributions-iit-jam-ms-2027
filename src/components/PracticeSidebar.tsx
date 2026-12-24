import React, { useEffect, useState } from 'react';
import { FilterX, Search } from 'lucide-react';
import { isResponseAttempted } from '../utils/grading';
import type {
  AttemptRecord,
  DifficultyLevel,
  FilterStatus,
  MockSession,
  ModuleMeta,
  PatternMeta,
  PracticeFilters,
  Problem,
  QuestionFormat,
} from '../types/trainer';

interface PracticeSidebarProps {
  modules: ModuleMeta[];
  patterns: PatternMeta[];
  filteredProblems: Problem[];
  activeProblemId: string;
  filters: PracticeFilters;
  attempts: Record<string, AttemptRecord>;
  bookmarks: Set<string>;
  weakPatternCount: number;
  mockSession: MockSession | null;
  onFiltersChange: (next: PracticeFilters) => void;
  onResetFilters: () => void;
  onSelectProblem: (problemId: string) => void;
}

export const PracticeSidebar: React.FC<PracticeSidebarProps> = ({
  modules,
  patterns,
  filteredProblems,
  activeProblemId,
  filters,
  attempts,
  bookmarks,
  weakPatternCount,
  mockSession,
  onFiltersChange,
  onResetFilters,
  onSelectProblem,
}) => {
  const inMock = Boolean(mockSession);
  const mockSubmitted = Boolean(mockSession?.submittedAt);
  const [mockPaletteFilter, setMockPaletteFilter] = useState<'ALL' | 'UNANSWERED' | 'MARKED' | 'WRONG'>('ALL');

  useEffect(() => {
    setMockPaletteFilter('ALL');
  }, [mockSession?.id]);

  const visiblePatterns =
    filters.module === 'ALL'
      ? patterns
      : patterns.filter((p) => p.module === filters.module);

  const paletteProblems = mockSession
    ? filteredProblems.filter((q) => {
        if (mockPaletteFilter === 'ALL') return true;
        if (mockPaletteFilter === 'UNANSWERED') return !isResponseAttempted(mockSession.responses[q.id]);
        if (mockPaletteFilter === 'MARKED') return mockSession.markedForReview.includes(q.id);
        if (mockPaletteFilter === 'WRONG') {
          if (!mockSubmitted) return false;
          const res = mockSession.responses[q.id];
          if (!isResponseAttempted(res)) return false;
          return !attempts[q.id]?.isCorrect;
        }
        return true;
      })
    : filteredProblems;

  const getPaletteStatus = (q: Problem): string => {
    if (mockSession) {
      if (mockSession.markedForReview.includes(q.id)) return 'pal-review';
      if (mockSubmitted) {
        const res = mockSession.responses[q.id];
        if (!isResponseAttempted(res)) return 'pal-unattempted';
        const att = attempts[q.id];
        return att?.isCorrect ? 'pal-correct' : 'pal-wrong';
      }
      return isResponseAttempted(mockSession.responses[q.id]) ? 'pal-answered' : 'pal-unattempted';
    }
    const att = attempts[q.id];
    if (att) return att.isCorrect ? 'pal-correct' : 'pal-wrong';
    if (bookmarks.has(q.id)) return 'pal-saved';
    return 'pal-unattempted';
  };

  return (
    <aside className="practice-sidebar" aria-label="Filters and question palette">
      {!inMock ? (
        <search className="filter-panel" aria-label="Filter problems">
          <div className="filter-header">
            <h2 className="sidebar-title">Filters</h2>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={onResetFilters}
            >
              <FilterX size={13} aria-hidden="true" />
              Reset
            </button>
          </div>

          <div className="search-input-wrap">
            <Search size={14} aria-hidden="true" className="search-icon" />
            <label htmlFor="problem-search" className="visually-hidden">
              Search questions, patterns, or keywords
            </label>
            <input
              id="problem-search"
              type="search"
              placeholder="Search Q#, P01, BVN, CLT..."
              value={filters.query}
              onChange={(e) => onFiltersChange({ ...filters, query: e.target.value })}
            />
          </div>

          <div className="filter-grid">
            <div className="form-field">
              <label htmlFor="filter-module">Module</label>
              <select
                id="filter-module"
                value={filters.module}
                onChange={(e) =>
                  onFiltersChange({ ...filters, module: e.target.value, patternId: 'ALL' })
                }
              >
                <option value="ALL">All Modules (A–F)</option>
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    Module {m.id}: {m.questionRange}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="filter-pattern">Pattern</label>
              <select
                id="filter-pattern"
                value={filters.patternId}
                onChange={(e) => onFiltersChange({ ...filters, patternId: e.target.value })}
              >
                <option value="ALL">All Patterns ({visiblePatterns.length})</option>
                {visiblePatterns.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id}: {p.title.slice(0, 38)}{p.title.length > 38 ? '…' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="filter-format">Format</label>
              <select
                id="filter-format"
                value={filters.format}
                onChange={(e) =>
                  onFiltersChange({ ...filters, format: e.target.value as 'ALL' | QuestionFormat })
                }
              >
                <option value="ALL">All Formats</option>
                <option value="MCQ">MCQ</option>
                <option value="MSQ">MSQ</option>
                <option value="NAT">NAT</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="filter-difficulty">Difficulty</label>
              <select
                id="filter-difficulty"
                value={filters.difficulty}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    difficulty: e.target.value as 'ALL' | DifficultyLevel,
                  })
                }
              >
                <option value="ALL">All Levels</option>
                <option value="Core">Core (1m)</option>
                <option value="Exam-Standard">Exam-Standard (2m)</option>
                <option value="Trap-Heavy">Trap-Heavy (2m)</option>
              </select>
            </div>

            <div className="form-field filter-span-2">
              <label htmlFor="filter-status">Status</label>
              <select
                id="filter-status"
                value={filters.status}
                onChange={(e) =>
                  onFiltersChange({ ...filters, status: e.target.value as FilterStatus })
                }
              >
                <option value="ALL">All Statuses</option>
                <option value="UNATTEMPTED">Unattempted</option>
                <option value="CORRECT">Correct</option>
                <option value="WRONG">Wrong / Needs Retry</option>
                <option value="BOOKMARKED">Saved / Bookmarked</option>
                <option value="WEAK">Weak Patterns ({weakPatternCount})</option>
              </select>
            </div>
          </div>

          <label className="checkbox-inline filter-hybrid">
            <input
              type="checkbox"
              checked={filters.hybridOnly}
              onChange={(e) => onFiltersChange({ ...filters, hybridOnly: e.target.checked })}
            />
            <span>Hybrid / Twist problems only</span>
          </label>
        </search>
      ) : (
        <div className="filter-panel">
          <h2 className="sidebar-title">Mock Palette</h2>
          <p className="muted-note">{mockSession?.title}</p>
          <div className="mock-palette-tabs" role="group" aria-label="Filter mock palette">
            <button
              type="button"
              className={`mock-palette-tab ${mockPaletteFilter === 'ALL' ? 'mock-palette-tab-active' : ''}`}
              onClick={() => setMockPaletteFilter('ALL')}
            >
              All ({filteredProblems.length})
            </button>
            <button
              type="button"
              className={`mock-palette-tab ${mockPaletteFilter === 'UNANSWERED' ? 'mock-palette-tab-active' : ''}`}
              onClick={() => setMockPaletteFilter('UNANSWERED')}
            >
              Blank ({filteredProblems.filter((q) => !isResponseAttempted(mockSession?.responses[q.id])).length})
            </button>
            <button
              type="button"
              className={`mock-palette-tab ${mockPaletteFilter === 'MARKED' ? 'mock-palette-tab-active' : ''}`}
              onClick={() => setMockPaletteFilter('MARKED')}
            >
              Flagged ({mockSession?.markedForReview.length ?? 0})
            </button>
            {mockSubmitted ? (
              <button
                type="button"
                className={`mock-palette-tab ${mockPaletteFilter === 'WRONG' ? 'mock-palette-tab-active' : ''}`}
                onClick={() => setMockPaletteFilter('WRONG')}
              >
                Wrong (
                {
                  filteredProblems.filter((q) => {
                    const res = mockSession?.responses[q.id];
                    return isResponseAttempted(res) && !attempts[q.id]?.isCorrect;
                  }).length
                }
                )
              </button>
            ) : null}
          </div>
        </div>
      )}

      <div className="palette-panel">
        <div className="palette-header">
          <h3 className="palette-title">Questions ({paletteProblems.length})</h3>
        </div>

        <div className="palette-legend" aria-hidden="true">
          <span className="legend-dot pal-correct">OK</span>
          <span className="legend-dot pal-wrong">X</span>
          {inMock && !mockSubmitted ? (
            <>
              <span className="legend-dot pal-answered">Ans</span>
              <span className="legend-dot pal-review">Rev</span>
            </>
          ) : (
            <span className="legend-dot pal-saved">★</span>
          )}
        </div>

        <div className="palette-grid" role="list" aria-label="Question navigator">
          {paletteProblems.map((q) => {
            const isActive = q.id === activeProblemId;
            const statusClass = getPaletteStatus(q);
            return (
              <button
                key={q.id}
                type="button"
                role="listitem"
                aria-current={isActive ? 'true' : undefined}
                aria-label={`${q.label}, ${q.patternId}, ${q.format}`}
                className={`palette-btn ${statusClass} ${isActive ? 'pal-active' : ''}`}
                onClick={() => onSelectProblem(q.id)}
              >
                {q.number}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
