import React from 'react';
import { CheckCircle2, LogOut, Pause, Play, PlusCircle, Timer } from 'lucide-react';
import { formatMarks } from '../utils/grading';
import type { MockSession } from '../types/trainer';

interface MockBarProps {
  session: MockSession;
  remainingSec: number;
  answeredCount: number;
  markedCount: number;
  isPaused: boolean;
  onTogglePause: () => void;
  onSubmitMock: () => void;
  onStartNewMock: () => void;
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
  markedCount,
  isPaused,
  onTogglePause,
  onSubmitMock,
  onStartNewMock,
  onExitMock,
  onJumpToFirstMissed,
}) => {
  const lowTime = !session.submittedAt && !isPaused && remainingSec <= 300;
  const totalQuestions = session.config.questionIds.length;

  const handleConfirmSubmit = () => {
    const unanswered = totalQuestions - answeredCount;
    if (unanswered > 0) {
      const ok = window.confirm(
        `Submit mock now? You still have ${unanswered} unanswered question${unanswered === 1 ? '' : 's'} out of ${totalQuestions}.`,
      );
      if (!ok) return;
    }
    onSubmitMock();
  };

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
            {isPaused ? <span className="mock-paused-pill">Paused</span> : null}
            <span className="mock-progress">
              {answeredCount} / {totalQuestions} answered
              {markedCount > 0 ? ` · ${markedCount} flagged` : ''}
            </span>
          </>
        ) : (
          <span className="mock-submitted-pill">Submitted</span>
        )}
      </div>

      <div className="mock-bar-actions">
        {!session.submittedAt ? (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onTogglePause}>
              {isPaused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
              <span>{isPaused ? 'Resume' : 'Pause'}</span>
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleConfirmSubmit}>
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>Submit Mock</span>
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onJumpToFirstMissed}>
              Review Missed
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onStartNewMock}>
              <PlusCircle size={15} aria-hidden="true" />
              <span>New Mock</span>
            </button>
          </>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExitMock}>
          <LogOut size={15} aria-hidden="true" />
          <span>{session.submittedAt ? 'Exit to Setup' : 'Exit Mock'}</span>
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
