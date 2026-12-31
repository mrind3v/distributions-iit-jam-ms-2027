import React from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Lightbulb,
  NotebookPen,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { MathText } from './MathText';
import {
  formatAnswerKey,
  formatMarks,
  isResponseAttempted,
  parseNumericInput,
  toggleMsqOption,
} from '../utils/grading';
import type {
  AttemptRecord,
  OptionId,
  Problem,
  UserResponse,
} from '../types/trainer';

interface QuestionCardProps {
  problem: Problem;
  patternTitle: string;
  position: number;
  totalFiltered: number;
  response: UserResponse;
  attempt?: AttemptRecord;
  isBookmarked: boolean;
  hasMistake: boolean;
  negativeMarking: boolean;
  mockMode: boolean;
  mockSubmitted: boolean;
  markedForReview: boolean;
  onResponseChange: (next: UserResponse) => void;
  onClearResponse: () => void;
  onCheckAnswer: () => void;
  onOpenDrawer: () => void;
  onToggleBookmark: () => void;
  onToggleReview: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  problem,
  patternTitle,
  position,
  totalFiltered,
  response,
  attempt,
  isBookmarked,
  hasMistake,
  negativeMarking,
  mockMode,
  mockSubmitted,
  markedForReview,
  onResponseChange,
  onClearResponse,
  onCheckAnswer,
  onOpenDrawer,
  onToggleBookmark,
  onToggleReview,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
}) => {
  const showFeedback = mockMode ? mockSubmitted : Boolean(attempt);
  const attemptedNow = isResponseAttempted(response);
  const natInvalid =
    problem.format === 'NAT' &&
    response.kind === 'NAT' &&
    response.raw.trim().length > 0 &&
    parseNumericInput(response.raw) === null;

  const negPenaltyLabel =
    problem.format === 'MCQ' && negativeMarking
      ? `-${problem.marks}/3`
      : '0';

  const getOptionStateClass = (optId: OptionId): string => {
    if (!showFeedback) return '';
    if (problem.answer.kind === 'MCQ') {
      const selected = response.kind === 'MCQ' ? response.selected : null;
      if (optId === problem.answer.correct) return 'option-correct';
      if (selected === optId && optId !== problem.answer.correct) return 'option-wrong';
    }
    if (problem.answer.kind === 'MSQ') {
      const selected = response.kind === 'MSQ' ? response.selected : [];
      const isKey = problem.answer.correct.includes(optId);
      const isPicked = selected.includes(optId);
      if (isKey && isPicked) return 'option-correct';
      if (isKey && !isPicked) return 'option-missed';
      if (!isKey && isPicked) return 'option-wrong';
    }
    return '';
  };

  return (
    <article className="question-card" aria-labelledby="active-question-heading">
      <div className="question-card-top">
        <div className="question-identity">
          <h2 id="active-question-heading" className="question-heading" tabIndex={-1}>
            {problem.label}
          </h2>
          <span className="question-pos" aria-label={`Question ${position} of ${totalFiltered}`}>
            {position} / {totalFiltered}
          </span>
        </div>

        <div className="question-actions-top">
          {mockMode ? (
            <button
              type="button"
              className={`btn btn-ghost btn-sm ${markedForReview ? 'btn-active-warn' : ''}`}
              aria-pressed={markedForReview}
              onClick={onToggleReview}
            >
              <Flag size={15} aria-hidden="true" />
              <span>{markedForReview ? 'Marked' : 'Mark review'}</span>
            </button>
          ) : (
            <button
              type="button"
              className={`btn btn-ghost btn-sm ${isBookmarked ? 'btn-active-accent' : ''}`}
              aria-pressed={isBookmarked}
              onClick={onToggleBookmark}
            >
              <Bookmark size={15} aria-hidden="true" />
              <span>{isBookmarked ? 'Saved' : 'Save'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="tag-row" aria-label="Problem metadata">
        <span className="tag tag-pattern" title={patternTitle}>
          {problem.patternId} · Module {problem.module}
        </span>
        <span className={`tag tag-format tag-${problem.format.toLowerCase()}`}>
          {problem.format}
        </span>
        <span className={`tag tag-diff tag-${problem.difficulty.toLowerCase().replace(/[^a-z]/g, '')}`}>
          {problem.difficulty}
        </span>
        {problem.isHybridTwist ? (
          <span className="tag tag-hybrid">
            <Sparkles size={12} aria-hidden="true" />
            Hybrid / Twist
          </span>
        ) : null}
        <span className="tag tag-meta">
          <Clock size={12} aria-hidden="true" />
          {problem.targetTimeMin} min
        </span>
        <span className="tag tag-meta">
          +{problem.marks} / {negPenaltyLabel} marks
        </span>
      </div>

      <p className="pattern-subtitle">
        <MathText text={patternTitle} />
      </p>

      <div className="question-statement">
        <MathText text={problem.statement} />
      </div>

      {problem.format === 'MCQ' ? (
        <fieldset className="options-fieldset" disabled={mockMode && mockSubmitted}>
          <legend className="options-legend">Select one option (single correct)</legend>
          {problem.options.map((opt) => {
            const checked = response.kind === 'MCQ' && response.selected === opt.id;
            const inputId = `${problem.id}-opt-${opt.id}`;
            return (
              <label
                key={opt.id}
                htmlFor={inputId}
                className={`option-item ${checked ? 'option-selected' : ''} ${getOptionStateClass(opt.id)}`}
              >
                <input
                  id={inputId}
                  type="radio"
                  name={`${problem.id}-mcq`}
                  value={opt.id}
                  checked={checked}
                  onChange={() => onResponseChange({ kind: 'MCQ', selected: opt.id })}
                />
                <span className="option-badge" aria-hidden="true">
                  {opt.id}
                </span>
                <span className="option-text">
                  <MathText text={opt.text} />
                </span>
              </label>
            );
          })}
        </fieldset>
      ) : null}

      {problem.format === 'MSQ' ? (
        <fieldset className="options-fieldset" disabled={mockMode && mockSubmitted}>
          <legend className="options-legend">
            Select one or more options (no partial credit, no negative marking)
          </legend>
          {problem.options.map((opt) => {
            const checked = response.kind === 'MSQ' && response.selected.includes(opt.id);
            const inputId = `${problem.id}-opt-${opt.id}`;
            return (
              <label
                key={opt.id}
                htmlFor={inputId}
                className={`option-item ${checked ? 'option-selected' : ''} ${getOptionStateClass(opt.id)}`}
              >
                <input
                  id={inputId}
                  type="checkbox"
                  value={opt.id}
                  checked={checked}
                  onChange={() => {
                    const current = response.kind === 'MSQ' ? response.selected : [];
                    onResponseChange({ kind: 'MSQ', selected: toggleMsqOption(current, opt.id) });
                  }}
                />
                <span className="option-badge" aria-hidden="true">
                  {opt.id}
                </span>
                <span className="option-text">
                  <MathText text={opt.text} />
                </span>
              </label>
            );
          })}
        </fieldset>
      ) : null}

      {problem.format === 'NAT' ? (
        <div className="nat-block">
          <label htmlFor={`${problem.id}-nat`} className="nat-label">
            Numerical Answer (no negative marking)
          </label>
          <span id={`${problem.id}-nat-hint`} className="nat-hint">
            Enter an exact integer or decimal number (e.g., <code>0.75</code>, <code>-2</code>, <code>40</code>).
            {problem.answer.kind === 'NAT' && !problem.answer.isExact
              ? ` Rounding tolerance of ±${problem.answer.tol} is applied on check.`
              : ''}
          </span>
          <input
            id={`${problem.id}-nat`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            aria-describedby={`${problem.id}-nat-hint`}
            aria-invalid={natInvalid ? 'true' : undefined}
            className={`nat-input ${natInvalid ? 'nat-input-invalid' : ''}`}
            value={response.kind === 'NAT' ? response.raw : ''}
            disabled={mockMode && mockSubmitted}
            placeholder="Type numeric value"
            onChange={(e) => onResponseChange({ kind: 'NAT', raw: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !mockMode && attemptedNow && !natInvalid) {
                onCheckAnswer();
              }
            }}
          />
          {natInvalid ? (
            <p className="nat-error" role="alert">
              Please enter a valid decimal or integer (fractions like 1/2 are not accepted).
            </p>
          ) : null}
        </div>
      ) : null}

      {showFeedback && attempt ? (
        <div
          className={`feedback-banner ${attempt.isCorrect ? 'feedback-correct' : 'feedback-wrong'}`}
          role="status"
          aria-live="polite"
        >
          <div className="feedback-head">
            {attempt.isCorrect ? (
              <CheckCircle2 size={20} aria-hidden="true" />
            ) : (
              <XCircle size={20} aria-hidden="true" />
            )}
            <strong>
              {attempt.isCorrect ? 'Correct!' : 'Incorrect'} —{' '}
              {attempt.marksAwarded >= 0 ? `+${formatMarks(attempt.marksAwarded)}` : formatMarks(attempt.marksAwarded)}{' '}
              marks
            </strong>
          </div>
          <p className="feedback-key">
            Answer Key: <strong>{formatAnswerKey(problem)}</strong>
            {attempt.negativeApplied ? ' (JAM negative marking applied)' : ''}
          </p>
        </div>
      ) : null}

      <div className="question-footer">
        <div className="footer-left">
          {!mockMode ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!attemptedNow || natInvalid}
                onClick={onCheckAnswer}
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{attempt ? 'Re-check' : 'Check Answer'}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onOpenDrawer}
              >
                <Lightbulb size={16} aria-hidden="true" />
                <span>{hasMistake ? 'Solution & Mistake Log' : 'Solution & Cues'}</span>
                {hasMistake ? <NotebookPen size={14} aria-hidden="true" /> : null}
              </button>
            </>
          ) : mockSubmitted ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onOpenDrawer}
            >
              <Lightbulb size={16} aria-hidden="true" />
              <span>View Solution &amp; Cues</span>
            </button>
          ) : null}

          <button
            type="button"
            className="btn btn-ghost"
            disabled={!attemptedNow || (mockMode && mockSubmitted)}
            onClick={onClearResponse}
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>

        <div className="footer-nav">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={!hasPrev}
            onClick={onPrev}
            aria-label="Previous question"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!hasNext}
            onClick={onNext}
            aria-label="Next question"
          >
            <span>Next</span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="kbd-hint">
        Shortcuts: <kbd>1</kbd>–<kbd>4</kbd> options · <kbd>P</kbd>/<kbd>←</kbd> prev · <kbd>N</kbd>/<kbd>→</kbd> next · <kbd>Enter</kbd> submit · <kbd>S</kbd> solution · <kbd>F</kbd> flag
      </p>
    </article>
  );
};
