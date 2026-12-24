import React from 'react';
import { CheckCircle2, LogOut, Timer } from 'lucide-react';
import { formatMarks } from '../utils/grading';
import type { MockSession } from '../types/trainer';

interface MockBarProps {
  session: MockSession;
  remainingSec: number;
  answeredCount: number;
  onSubmitMock: () => void;
  onExitMock: () => void;
  onJumpToFirstMissed: () => void;
}

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export const MockBar: React.FC<MockBarProps> = ({
  session,
  remainingSec,
  answeredCount,
  onSubmitMock,
  onExitMock,
  onJumpToFirstMissed,
}) => {
  const lowTime = !session.submittedAt && remainingSec <= 300;

  return (
    <section className={`mock-bar ${lowTime ? 'mock-bar-urgent' : ''}`} aria-label="Timed mock status">
      <div className="mock-bar-info">
        <Timer size={17} aria-hidden="true" />
        <strong>{session.title}</strong>
        {!session.submittedAt ? (
          <>
            <span className="mock-clock" aria-label={`Time remaining ${formatClock(remainingSec)}`}>
              {formatClock(remainingSec)}
            </span>
            <span className="mock-progress">
              {answeredCount} / {session.config.questionIds.length} answered
            </span>
          </>
        ) : (
          <span className="mock-submitted-pill">Submitted</span>
        )}
      </div>

      <div className="mock-bar-actions">
        {!session.submittedAt ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={onSubmitMock}>
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>Submit Mock</span>
          </button>
        ) : (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onJumpToFirstMissed}>
            Review Missed
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExitMock}>
          <LogOut size={15} aria-hidden="true" />
          <span>Exit Mock</span>
        </button>
      </div>

      {session.results ? (
        <div className="mock-results-grid" role="region" aria-label="Mock test results">
          <div className="kpi-mini">
            <span>Net Score</span>
            <strong>
              {formatMarks(session.results.netMarks)} / {session.results.maxMarks}
            </strong>
          </div>
          <div className="kpi-mini">
            <span>Correct / Wrong / Blank</span>
            <strong>
              {session.results.correct} / {session.results.wrong} / {session.results.unattempted}
            </strong>
          </div>
          <div className="kpi-mini">
            <span>Penalty Deducted</span>
            <strong>−{formatMarks(session.results.penaltyMarks)}</strong>
          </div>
          <div className="kpi-mini">
            <span>By Format (Correct/Total)</span>
            <strong>
              MCQ {session.results.byFormat.MCQ.correct}/{session.results.byFormat.MCQ.total} · MSQ{' '}
              {session.results.byFormat.MSQ.correct}/{session.results.byFormat.MSQ.total} · NAT{' '}
              {session.results.byFormat.NAT.correct}/{session.results.byFormat.NAT.total}
            </strong>
          </div>
        </div>
      ) : null}
    </section>
  );
};
