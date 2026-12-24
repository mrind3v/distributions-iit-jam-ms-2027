import React, { useMemo, useState } from 'react';
import {
  Clock,
  History,
  Layers,
  Shuffle,
  Target,
  Timer,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  formatMarks,
  getRecommendedFullSetDurationMin,
  getRecommendedModuleDurationMin,
} from '../utils/grading';
import type {
  MockHistoryEntry,
  MockPreset,
  ModuleMeta,
  Problem,
} from '../types/trainer';

interface TimedMockViewProps {
  unitTitle: string;
  problems: Problem[];
  modules: ModuleMeta[];
  weakPatternCount: number;
  defaultNegativeMarking: boolean;
  history: MockHistoryEntry[];
  onStart: (
    preset: MockPreset,
    opts: {
      moduleId?: string;
      durationMin: number;
      negativeMarking: boolean;
      shuffle?: boolean;
    },
  ) => void;
  onClearHistory: () => void;
}

function formatHours(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function formatElapsed(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, '0')}s`;
  return `${secs}s`;
}

export const TimedMockView: React.FC<TimedMockViewProps> = ({
  unitTitle,
  problems,
  modules,
  weakPatternCount,
  defaultNegativeMarking,
  history,
  onStart,
  onClearHistory,
}) => {
  const fullTargetMin = useMemo(
    () => getRecommendedFullSetDurationMin(problems),
    [problems],
  );
  const jamPaceMin = useMemo(() => problems.length * 3, [problems.length]);
  const maxAllowedMin = useMemo(
    () => Math.max(600, problems.length * 4),
    [problems.length],
  );

  const stats = useMemo(() => {
    let mcq = 0;
    let msq = 0;
    let nat = 0;
    let totalMarks = 0;
    let targetSum = 0;
    const patterns = new Set<string>();
    for (const q of problems) {
      if (q.format === 'MCQ') mcq += 1;
      else if (q.format === 'MSQ') msq += 1;
      else nat += 1;
      totalMarks += q.marks;
      targetSum += q.targetTimeMin;
      patterns.add(q.patternId);
    }
    return {
      total: problems.length,
      mcq,
      msq,
      nat,
      totalMarks,
      targetSum: Math.round(targetSum * 10) / 10,
      patternCount: patterns.size,
    };
  }, [problems]);

  const [fullDurationMin, setFullDurationMin] = useState<number>(fullTargetMin);
  const [shuffleFull, setShuffleFull] = useState<boolean>(false);
  const [negativeMarking, setNegativeMarking] = useState<boolean>(defaultNegativeMarking);

  const [full60Min, setFull60Min] = useState<number>(120);
  const [quick30Min, setQuick30Min] = useState<number>(60);
  const [moduleId, setModuleId] = useState<string>(modules[0]?.id ?? 'A');
  const [moduleMin, setModuleMin] = useState<number>(() =>
    getRecommendedModuleDurationMin(problems, modules[0]?.id ?? 'A'),
  );
  const [weakMin, setWeakMin] = useState<number>(40);

  const clampFullDuration = (val: number) =>
    Math.max(10, Math.min(maxAllowedMin, Number.isFinite(val) && val > 0 ? Math.round(val) : fullTargetMin));

  const clampSprintDuration = (val: number, fallback: number) =>
    Math.max(5, Math.min(360, Number.isFinite(val) && val > 0 ? Math.round(val) : fallback));

  const handleModuleChange = (nextMod: string) => {
    setModuleId(nextMod);
    setModuleMin(getRecommendedModuleDurationMin(problems, nextMod));
  };

  return (
    <div className="panel-stack">
      <div className="analytics-header">
        <div>
          <h2 className="view-title">Timed Mock Tests</h2>
          <p className="muted-note">
            Take a full-length CBT-style test of the entire {unitTitle} problem set or launch a focused sprint. Progress auto-saves locally with pause &amp; resume.
          </p>
        </div>

        <label className="neg-toggle" title="Applies only to wrong MCQ answers (−1/3 for 1m, −2/3 for 2m)">
          <input
            type="checkbox"
            checked={negativeMarking}
            onChange={(e) => setNegativeMarking(e.target.checked)}
          />
          <span>Apply JAM negative marking</span>
        </label>
      </div>

      {/* Featured Hero: Full-Length Entire Problem Set */}
      <section className="mock-hero-card" aria-labelledby="full-set-mock-heading">
        <div className="mock-hero-top">
          <div>
            <p className="drawer-eyebrow">Full-Length Test · Entire Problem Set</p>
            <h3 id="full-set-mock-heading" className="mock-hero-title">
              All {stats.total} Questions · Modules A–{modules[modules.length - 1]?.id ?? 'F'}
            </h3>
            <p className="muted-note">
              Mirrors every pattern ({stats.patternCount} patterns) without omissions. Recommended limit is derived from the exact sum of per-question target times ({stats.targetSum} min), rounded up cleanly to {fullTargetMin} min ({formatHours(fullTargetMin)}).
            </p>
          </div>
          <span className="tag tag-pattern">
            <Timer size={13} aria-hidden="true" />
            Pause &amp; Auto-save
          </span>
        </div>

        <div className="mock-hero-stats">
          <div className="kpi-mini">
            <span>Total Questions</span>
            <strong>
              {stats.total} ({stats.mcq} MCQ · {stats.msq} MSQ · {stats.nat} NAT)
            </strong>
          </div>
          <div className="kpi-mini">
            <span>Maximum Marks</span>
            <strong>{stats.totalMarks} marks</strong>
          </div>
          <div className="kpi-mini">
            <span>Patterns Covered</span>
            <strong>{stats.patternCount} / {stats.patternCount}</strong>
          </div>
          <div className="kpi-mini">
            <span>Sum of Target Times</span>
            <strong>{stats.targetSum} min ({formatHours(Math.round(stats.targetSum))})</strong>
          </div>
        </div>

        <div className="mock-hero-controls">
          <div>
            <span className="mock-control-label">Time Limit</span>
            <div className="mock-pace-row" role="group" aria-label="Full-length test time limit presets">
              <button
                type="button"
                className={`mock-pace-btn ${fullDurationMin === fullTargetMin ? 'mock-pace-active' : ''}`}
                onClick={() => setFullDurationMin(fullTargetMin)}
              >
                Recommended · {fullTargetMin} min ({formatHours(fullTargetMin)})
              </button>
              <button
                type="button"
                className={`mock-pace-btn ${fullDurationMin === jamPaceMin ? 'mock-pace-active' : ''}`}
                onClick={() => setFullDurationMin(jamPaceMin)}
              >
                JAM Pace (3m/Q) · {jamPaceMin} min ({formatHours(jamPaceMin)})
              </button>
              <label className="mock-custom-min">
                <span>Custom (min)</span>
                <input
                  id="full-set-duration"
                  type="number"
                  min={10}
                  max={maxAllowedMin}
                  value={fullDurationMin}
                  onChange={(e) => setFullDurationMin(Number(e.target.value))}
                />
              </label>
            </div>
          </div>

          <div className="mock-hero-options">
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={shuffleFull}
                onChange={(e) => setShuffleFull(e.target.checked)}
              />
              <Shuffle size={14} aria-hidden="true" />
              <span>Shuffle question order (default: Q1 → Q{stats.total})</span>
            </label>
          </div>

          <div className="mock-hero-cta">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                onStart('ENTIRE_SET', {
                  durationMin: clampFullDuration(fullDurationMin),
                  negativeMarking,
                  shuffle: shuffleFull,
                })
              }
            >
              <Timer size={16} aria-hidden="true" />
              <span>
                Start Full-Length Test ({stats.total} Qs · {clampFullDuration(fullDurationMin)} min)
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Focused Sprint Presets */}
      <section aria-labelledby="focused-sprints-heading">
        <h3 id="focused-sprints-heading" className="section-heading">
          <Zap size={17} aria-hidden="true" />
          Focused Timed Sprints
        </h3>

        <div className="mock-sprints-grid">
          <article className="mock-sprint-card">
            <div className="mock-sprint-head">
              <div>
                <h4>Full JAM-Style Paper (60 Qs)</h4>
                <p className="muted-note">30 MCQ · 10 MSQ · 20 NAT sampled across the set</p>
              </div>
              <span className="tag tag-format tag-mcq">60 Qs</span>
            </div>
            <div className="mock-sprint-controls">
              <div className="mock-pace-row">
                <button
                  type="button"
                  className={`mock-pace-btn ${full60Min === 120 ? 'mock-pace-active' : ''}`}
                  onClick={() => setFull60Min(120)}
                >
                  120 min
                </button>
                <button
                  type="button"
                  className={`mock-pace-btn ${full60Min === 180 ? 'mock-pace-active' : ''}`}
                  onClick={() => setFull60Min(180)}
                >
                  180 min
                </button>
                <label className="mock-custom-min">
                  <span>Min</span>
                  <input
                    type="number"
                    min={15}
                    max={300}
                    value={full60Min}
                    onChange={(e) => setFull60Min(Number(e.target.value))}
                  />
                </label>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  onStart('FULL_60', {
                    durationMin: clampSprintDuration(full60Min, 120),
                    negativeMarking,
                  })
                }
              >
                <Clock size={14} aria-hidden="true" />
                Start 60-Q Paper
              </button>
            </div>
          </article>

          <article className="mock-sprint-card">
            <div className="mock-sprint-head">
              <div>
                <h4>Quick Mixed Drill (30 Qs)</h4>
                <p className="muted-note">12 MCQ · 8 MSQ · 10 NAT for a 1-hour session</p>
              </div>
              <span className="tag tag-format tag-msq">30 Qs</span>
            </div>
            <div className="mock-sprint-controls">
              <div className="mock-pace-row">
                <button
                  type="button"
                  className={`mock-pace-btn ${quick30Min === 45 ? 'mock-pace-active' : ''}`}
                  onClick={() => setQuick30Min(45)}
                >
                  45 min
                </button>
                <button
                  type="button"
                  className={`mock-pace-btn ${quick30Min === 60 ? 'mock-pace-active' : ''}`}
                  onClick={() => setQuick30Min(60)}
                >
                  60 min
                </button>
                <label className="mock-custom-min">
                  <span>Min</span>
                  <input
                    type="number"
                    min={10}
                    max={180}
                    value={quick30Min}
                    onChange={(e) => setQuick30Min(Number(e.target.value))}
                  />
                </label>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  onStart('QUICK_30', {
                    durationMin: clampSprintDuration(quick30Min, 60),
                    negativeMarking,
                  })
                }
              >
                <Clock size={14} aria-hidden="true" />
                Start Quick Drill
              </button>
            </div>
          </article>

          <article className="mock-sprint-card">
            <div className="mock-sprint-head">
              <div>
                <h4>Single Module Sprint</h4>
                <p className="muted-note">Every question in one selected module</p>
              </div>
              <span className="tag tag-meta">
                <Layers size={12} aria-hidden="true" />
                Module
              </span>
            </div>
            <div className="mock-sprint-controls">
              <div className="form-field">
                <label htmlFor="sprint-module-select">Select Module</label>
                <select
                  id="sprint-module-select"
                  value={moduleId}
                  onChange={(e) => handleModuleChange(e.target.value)}
                >
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      Module {m.id}: {m.title} ({m.questionRange})
                    </option>
                  ))}
                </select>
              </div>
              <div className="mock-pace-row">
                <label className="mock-custom-min">
                  <span>Duration (min)</span>
                  <input
                    type="number"
                    min={10}
                    max={180}
                    value={moduleMin}
                    onChange={(e) => setModuleMin(Number(e.target.value))}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    onStart('MODULE', {
                      moduleId,
                      durationMin: clampSprintDuration(
                        moduleMin,
                        getRecommendedModuleDurationMin(problems, moduleId),
                      ),
                      negativeMarking,
                    })
                  }
                >
                  <Clock size={14} aria-hidden="true" />
                  Start Module {moduleId}
                </button>
              </div>
            </div>
          </article>

          <article className="mock-sprint-card">
            <div className="mock-sprint-head">
              <div>
                <h4>Weak-Pattern Recovery Sprint</h4>
                <p className="muted-note">
                  {weakPatternCount > 0
                    ? `Up to 25 Qs from your ${weakPatternCount} weak pattern(s)`
                    : 'Uses first 20 Qs until mistakes are recorded'}
                </p>
              </div>
              <span className="tag tag-format tag-nat">
                <Target size={12} aria-hidden="true" />
                Targeted
              </span>
            </div>
            <div className="mock-sprint-controls">
              <div className="mock-pace-row">
                <label className="mock-custom-min">
                  <span>Duration (min)</span>
                  <input
                    type="number"
                    min={10}
                    max={180}
                    value={weakMin}
                    onChange={(e) => setWeakMin(Number(e.target.value))}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    onStart('WEAK_PATTERNS', {
                      durationMin: clampSprintDuration(weakMin, 40),
                      negativeMarking,
                    })
                  }
                >
                  <Clock size={14} aria-hidden="true" />
                  Start Recovery Sprint
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Mock History */}
      {history.length > 0 ? (
        <section className="card-surface" aria-labelledby="mock-history-heading">
          <div className="analytics-header" style={{ marginBottom: 12 }}>
            <h3 id="mock-history-heading" className="section-heading" style={{ margin: 0 }}>
              <History size={17} aria-hidden="true" />
              Recent Mock History ({history.length})
            </h3>
            <button type="button" className="btn btn-ghost btn-xs" onClick={onClearHistory}>
              <Trash2 size={13} aria-hidden="true" />
              Clear History
            </button>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <caption>Completed timed mocks saved locally in this browser</caption>
              <thead>
                <tr>
                  <th scope="col">Test</th>
                  <th scope="col">Date</th>
                  <th scope="col">Score</th>
                  <th scope="col">Accuracy</th>
                  <th scope="col">Attempted</th>
                  <th scope="col">Time</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => {
                  const acc = h.attempted > 0 ? Math.round((h.correct / h.attempted) * 100) : 0;
                  return (
                    <tr key={h.id}>
                      <td>
                        <strong>{h.title}</strong>
                      </td>
                      <td>{new Date(h.completedAt).toLocaleDateString()}</td>
                      <td>
                        {formatMarks(h.netMarks)} / {h.maxMarks}
                      </td>
                      <td className={acc >= 70 ? 'text-ok' : 'text-danger'}>
                        {h.attempted > 0 ? `${acc}%` : '—'}
                      </td>
                      <td>
                        {h.attempted} / {h.totalQuestions}
                      </td>
                      <td>
                        {formatElapsed(h.elapsedSec)} / {formatHours(h.durationMin)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
};
