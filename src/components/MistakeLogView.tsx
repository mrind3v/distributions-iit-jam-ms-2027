import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileJson,
  Trash2,
} from 'lucide-react';
import { exportMistakesCsv, exportMistakesJson } from '../utils/storage';
import type { MistakeEntry, MistakeReason } from '../types/trainer';

interface MistakeLogViewProps {
  mistakes: MistakeEntry[];
  onJumpToProblem: (problemId: string) => void;
  onToggleResolved: (mistakeId: string) => void;
  onDeleteMistake: (mistakeId: string) => void;
}

export const MistakeLogView: React.FC<MistakeLogViewProps> = ({
  mistakes,
  onJumpToProblem,
  onToggleResolved,
  onDeleteMistake,
}) => {
  const [reasonFilter, setReasonFilter] = useState<'ALL' | MistakeReason>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'RESOLVED'>('ALL');

  const filtered = useMemo(() => {
    return mistakes
      .filter((m) => (reasonFilter === 'ALL' ? true : m.reason === reasonFilter))
      .filter((m) =>
        statusFilter === 'ALL' ? true : statusFilter === 'RESOLVED' ? m.resolved : !m.resolved,
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [mistakes, reasonFilter, statusFilter]);

  return (
    <div className="panel-stack">
      <div className="analytics-header">
        <div>
          <h2 className="view-title">Persistent Mistake Log</h2>
          <p className="muted-note">
            Stored locally in your browser (<code>localStorage</code>). Export anytime for revision.
          </p>
        </div>
        <div className="analytics-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={mistakes.length === 0}
            onClick={() => exportMistakesJson(mistakes)}
          >
            <FileJson size={15} aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={mistakes.length === 0}
            onClick={() => exportMistakesCsv(mistakes)}
          >
            <Download size={15} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <section className="card-surface mistake-filter-bar" aria-label="Filter mistake log">
        <div className="form-field">
          <label htmlFor="ml-reason">Error category</label>
          <select
            id="ml-reason"
            value={reasonFilter}
            onChange={(e) => setReasonFilter(e.target.value as 'ALL' | MistakeReason)}
          >
            <option value="ALL">All categories</option>
            <option value="Conceptual gap">Conceptual gap</option>
            <option value="Parameterization trap">Parameterization trap</option>
            <option value="Boundary / edge case">Boundary / edge case</option>
            <option value="Algebra / sign slip">Algebra / sign slip</option>
            <option value="Misread question">Misread question</option>
            <option value="Time pressure">Time pressure</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="ml-status">Status</label>
          <select
            id="ml-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'OPEN' | 'RESOLVED')}
          >
            <option value="ALL">All ({mistakes.length})</option>
            <option value="OPEN">Open ({mistakes.filter((m) => !m.resolved).length})</option>
            <option value="RESOLVED">Resolved ({mistakes.filter((m) => m.resolved).length})</option>
          </select>
        </div>
      </section>

      {filtered.length === 0 ? (
        <section className="card-surface empty-state">
          <h3>No mistake log entries yet</h3>
          <p className="muted-note">
            Open the <strong>Solution &amp; Cues</strong> drawer on any question to record your error category and shortcut takeaway.
          </p>
        </section>
      ) : (
        <div className="mistake-list">
          {filtered.map((entry) => (
            <article key={entry.id} className={`mistake-card ${entry.resolved ? 'mistake-resolved' : ''}`}>
              <div className="mistake-card-head">
                <div className="tag-row">
                  <strong>{entry.label}</strong>
                  <span className="tag tag-pattern">{entry.patternId}</span>
                  <span className={`tag tag-format tag-${entry.format.toLowerCase()}`}>{entry.format}</span>
                  <span className="tag tag-hybrid">{entry.reason}</span>
                  {entry.resolved ? <span className="tag tag-ok">Resolved</span> : null}
                </div>
                <span className="muted-note">{entry.updatedAt.slice(0, 10)}</span>
              </div>

              <p className="mistake-note-text">
                {entry.note || <em>No custom note added — click Retry to review the full solution &amp; trap cues.</em>}
              </p>

              <div className="mistake-card-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => onJumpToProblem(entry.problemId)}
                >
                  <span>Retry Question</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => onToggleResolved(entry.id)}
                >
                  <CheckCircle2 size={13} aria-hidden="true" />
                  <span>{entry.resolved ? 'Reopen' : 'Mark Resolved'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-xs"
                  onClick={() => onDeleteMistake(entry.id)}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
