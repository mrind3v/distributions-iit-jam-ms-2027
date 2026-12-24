import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  NotebookPen,
  Trash2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { MathText } from './MathText';
import { formatAnswerKey, formatMarks } from '../utils/grading';
import type {
  AttemptRecord,
  MistakeEntry,
  MistakeReason,
  PatternMeta,
  Problem,
} from '../types/trainer';

const MISTAKE_REASONS: MistakeReason[] = [
  'Conceptual gap',
  'Parameterization trap',
  'Boundary / edge case',
  'Algebra / sign slip',
  'Misread question',
  'Time pressure',
];

interface SolutionDrawerProps {
  open: boolean;
  problem: Problem;
  pattern: PatternMeta;
  attempt?: AttemptRecord;
  mistake?: MistakeEntry;
  onClose: () => void;
  onSaveMistake: (reason: MistakeReason, note: string, resolved: boolean) => void;
  onDeleteMistake: (mistakeId: string) => void;
}

export const SolutionDrawer: React.FC<SolutionDrawerProps> = ({
  open,
  problem,
  pattern,
  attempt,
  mistake,
  onClose,
  onSaveMistake,
  onDeleteMistake,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<MistakeReason>(mistake?.reason ?? 'Parameterization trap');
  const [note, setNote] = useState<string>(mistake?.note ?? '');
  const [resolved, setResolved] = useState<boolean>(mistake?.resolved ?? false);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    setReason(mistake?.reason ?? 'Parameterization trap');
    setNote(mistake?.note ?? '');
    setResolved(mistake?.resolved ?? false);
    setSavedFlash(false);
  }, [problem.id, mistake]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveMistake(reason, note.trim(), resolved);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  return (
    <dialog
      ref={dialogRef}
      className="revision-drawer"
      aria-labelledby="drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="drawer-inner">
        <header className="drawer-header">
          <div>
            <p className="drawer-eyebrow">
              {problem.patternId} · Module {problem.module} · {problem.format}
            </p>
            <h2 id="drawer-title" className="drawer-title">
              {problem.label} — Solution &amp; Revision
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Close solution drawer"
            onClick={onClose}
            autoFocus
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="drawer-body">
          {attempt ? (
            <div className={`drawer-verdict ${attempt.isCorrect ? 'verdict-ok' : 'verdict-bad'}`}>
              {attempt.isCorrect ? (
                <CheckCircle2 size={18} aria-hidden="true" />
              ) : (
                <XCircle size={18} aria-hidden="true" />
              )}
              <span>
                Last check: <strong>{attempt.isCorrect ? 'Correct' : 'Incorrect'}</strong> (
                {attempt.marksAwarded >= 0 ? `+${formatMarks(attempt.marksAwarded)}` : formatMarks(attempt.marksAwarded)} /{' '}
                {attempt.maxMarks} marks)
              </span>
            </div>
          ) : null}

          <section className="drawer-section answer-box" aria-label="Answer key">
            <h3>Exact Answer Key</h3>
            <p className="answer-box-value">{formatAnswerKey(problem)}</p>
          </section>

          <section className="drawer-section" aria-label="Fast exam-hall solution">
            <h3>
              <Lightbulb size={16} aria-hidden="true" /> Fast Exam-Hall Micro-Solution
            </h3>
            <ul className="solution-steps">
              {problem.solutionSteps.map((step, idx) => (
                <li key={idx}>
                  <MathText text={step} />
                </li>
              ))}
            </ul>
          </section>

          <section className="drawer-section mistake-alert" aria-label="Common mistake to avoid">
            <h3>
              <AlertTriangle size={16} aria-hidden="true" /> Common Mistake to Avoid
            </h3>
            <p>
              <MathText text={problem.commonMistake} />
            </p>
          </section>

          <details className="drawer-disclosure" open>
            <summary>
              <Zap size={15} aria-hidden="true" /> &ldquo;Spot It Fast&rdquo; Cue &amp; Pattern Traps ({pattern.id})
            </summary>
            <div className="drawer-disclosure-content">
              <p>
                <strong>Pattern:</strong> <MathText text={pattern.title} />
              </p>
              <p>
                <strong>Spot It Fast:</strong> <MathText text={problem.spotItFast} />
              </p>
              <p>
                <strong>Core Trap Patterns:</strong> <MathText text={problem.trapNote} />
              </p>
              <p className="muted-note">
                <strong>Short-notes ref:</strong> {pattern.shortNotesRefs}
              </p>
            </div>
          </details>

          <section className="drawer-section mistake-log-box" aria-label="Mistake log entry">
            <h3>
              <NotebookPen size={16} aria-hidden="true" /> Persistent Mistake Log
            </h3>
            <form onSubmit={handleSubmit} className="mistake-form">
              <div className="form-field">
                <label htmlFor="mistake-reason">Error category</label>
                <select
                  id="mistake-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value as MistakeReason)}
                >
                  {MISTAKE_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="mistake-note">Your takeaway / shortcut reminder</label>
                <textarea
                  id="mistake-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Remember Gamma scale vs rate, check F(a^-) at closed left endpoint..."
                />
              </div>

              {mistake ? (
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={resolved}
                    onChange={(e) => setResolved(e.target.checked)}
                  />
                  <span>Mark this mistake as resolved</span>
                </label>
              ) : null}

              <div className="mistake-form-actions">
                <button type="submit" className="btn btn-primary btn-sm">
                  {mistake ? 'Update Entry' : 'Save to Mistake Log'}
                </button>
                {mistake ? (
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm"
                    onClick={() => onDeleteMistake(mistake.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                ) : null}
                {savedFlash ? (
                  <span className="save-flash" role="status">
                    Saved!
                  </span>
                ) : null}
              </div>
            </form>
          </section>
        </div>
      </div>
    </dialog>
  );
};
