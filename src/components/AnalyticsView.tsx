import React from 'react';
import { ArrowRight, RotateCcw, Target, TrendingUp } from 'lucide-react';
import { MathText } from './MathText';
import { formatMarks } from '../utils/grading';
import type { PatternStats } from '../utils/grading';
import type { AttemptRecord, ModuleMeta, Problem } from '../types/trainer';

interface AnalyticsViewProps {
  modules: ModuleMeta[];
  problems: Problem[];
  patternStats: PatternStats[];
  attempts: Record<string, AttemptRecord>;
  negativeMarking: boolean;
  onPracticePattern: (patternId: string) => void;
  onLaunchWeakQueue: () => void;
  onResetProgress: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  modules,
  problems,
  patternStats,
  attempts,
  negativeMarking,
  onPracticePattern,
  onLaunchWeakQueue,
  onResetProgress,
}) => {
  const totalQ = problems.length;
  const attemptedList = problems.filter((q) => Boolean(attempts[q.id]));
  const correctCount = attemptedList.filter((q) => attempts[q.id]?.isCorrect).length;
  const wrongCount = attemptedList.length - correctCount;
  const totalMax = problems.reduce((s, q) => s + q.marks, 0);
  const netMarks = patternStats.reduce((s, p) => s + p.netMarks, 0);
  const accuracy = attemptedList.length > 0 ? Math.round((correctCount / attemptedList.length) * 100) : 0;

  const weakQueue = patternStats
    .filter((p) => p.wrong > 0)
    .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100) || b.wrong - a.wrong);

  const moduleSummary = modules.map((mod) => {
    const modStats = patternStats.filter((p) => p.pattern.module === mod.id);
    const total = modStats.reduce((s, p) => s + p.total, 0);
    const attempted = modStats.reduce((s, p) => s + p.attempted, 0);
    const correct = modStats.reduce((s, p) => s + p.correct, 0);
    const net = modStats.reduce((s, p) => s + p.netMarks, 0);
    const max = modStats.reduce((s, p) => s + p.maxMarks, 0);
    const acc = attempted > 0 ? Math.round((correct / attempted) * 100) : null;
    return { mod, total, attempted, correct, net, max, acc };
  });

  return (
    <div className="panel-stack">
      <div className="analytics-header">
        <div>
          <h2 className="view-title">Performance &amp; Pattern Analytics</h2>
          <p className="muted-note">
            Scoring mode: {negativeMarking ? 'JAM MS Negative Marking ON (−1/3 for 1m MCQ, −2/3 for 2m MCQ)' : 'Practice Mode (No negative marking)'}
          </p>
        </div>
        <div className="analytics-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={weakQueue.length === 0}
            onClick={onLaunchWeakQueue}
          >
            <Target size={15} aria-hidden="true" />
            <span>Practice Weak Queue ({weakQueue.length})</span>
          </button>
          <button
            type="button"
            className="btn btn-danger-ghost btn-sm"
            onClick={onResetProgress}
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>Reset Progress</span>
          </button>
        </div>
      </div>

      <section className="kpi-grid" aria-label="Overall progress summary">
        <div className="kpi-card">
          <span className="kpi-label">Attempted</span>
          <strong className="kpi-value">
            {attemptedList.length} / {totalQ}
          </strong>
          <span className="kpi-sub">{totalQ - attemptedList.length} remaining</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Accuracy</span>
          <strong className="kpi-value">{accuracy}%</strong>
          <span className="kpi-sub">
            {correctCount} correct · {wrongCount} wrong
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Net Marks</span>
          <strong className="kpi-value">
            {formatMarks(netMarks)} / {totalMax}
          </strong>
          <span className="kpi-sub">{negativeMarking ? 'Includes MCQ penalties' : 'Raw positive marks'}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Weak Patterns</span>
          <strong className="kpi-value">{weakQueue.length}</strong>
          <span className="kpi-sub">Patterns with ≥ 1 wrong check</span>
        </div>
      </section>

      {weakQueue.length > 0 ? (
        <section className="card-surface" aria-labelledby="weak-queue-heading">
          <h3 id="weak-queue-heading" className="section-heading">
            <TrendingUp size={17} aria-hidden="true" /> Weak-Pattern Recovery Queue
          </h3>
          <div className="weak-list">
            {weakQueue.slice(0, 8).map((item) => (
              <div key={item.pattern.id} className="weak-item">
                <div>
                  <strong>{item.pattern.id}</strong> — <MathText text={item.pattern.title} />
                  <span className="weak-meta">
                    {item.correct}/{item.attempted} correct ({item.accuracy}%) · {item.wrong} missed
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => onPracticePattern(item.pattern.id)}
                >
                  <span>Drill</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card-surface" aria-labelledby="module-table-heading">
        <h3 id="module-table-heading" className="section-heading">
          Module Summary (A–F)
        </h3>
        <div className="table-scroll">
          <table className="data-table">
            <caption>Accuracy and net marks by syllabus module</caption>
            <thead>
              <tr>
                <th scope="col">Module</th>
                <th scope="col">Title</th>
                <th scope="col">Attempted</th>
                <th scope="col">Correct</th>
                <th scope="col">Accuracy</th>
                <th scope="col">Net Marks</th>
              </tr>
            </thead>
            <tbody>
              {moduleSummary.map(({ mod, total, attempted, correct, net, max, acc }) => (
                <tr key={mod.id}>
                  <th scope="row">Module {mod.id}</th>
                  <td>{mod.title}</td>
                  <td>
                    {attempted} / {total}
                  </td>
                  <td>{correct}</td>
                  <td>{acc === null ? '—' : `${acc}%`}</td>
                  <td>
                    {formatMarks(net)} / {max}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card-surface" aria-labelledby="pattern-table-heading">
        <h3 id="pattern-table-heading" className="section-heading">
          All 36 Patterns Breakdown (P01–P36)
        </h3>
        <div className="table-scroll">
          <table className="data-table">
            <caption>Per-pattern accuracy, weak status, and drill actions</caption>
            <thead>
              <tr>
                <th scope="col">Pattern</th>
                <th scope="col">Module</th>
                <th scope="col">Archetype</th>
                <th scope="col">Progress</th>
                <th scope="col">Accuracy</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {patternStats.map((s) => (
                <tr key={s.pattern.id} className={s.isWeak ? 'row-weak' : ''}>
                  <th scope="row">{s.pattern.id}</th>
                  <td>{s.pattern.module}</td>
                  <td>
                    <MathText text={s.pattern.title} />
                    {s.pattern.gapFlag ? (
                      <span className="gap-badge">{s.pattern.gapFlag}</span>
                    ) : null}
                  </td>
                  <td>
                    {s.attempted} / {s.total}
                  </td>
                  <td>
                    {s.accuracy === null ? (
                      '—'
                    ) : (
                      <span className={s.accuracy < 70 ? 'text-danger' : 'text-ok'}>
                        {s.accuracy}%
                      </span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => onPracticePattern(s.pattern.id)}
                    >
                      Practice
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
