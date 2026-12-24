import React, { useEffect, useRef, useState } from 'react';
import { Timer, X } from 'lucide-react';
import type { MockPreset, ModuleMeta } from '../types/trainer';

interface MockSetupDialogProps {
  open: boolean;
  modules: ModuleMeta[];
  weakPatternCount: number;
  defaultNegativeMarking: boolean;
  onClose: () => void;
  onStart: (preset: MockPreset, moduleId: string, durationMin: number, negativeMarking: boolean) => void;
}

export const MockSetupDialog: React.FC<MockSetupDialogProps> = ({
  open,
  modules,
  weakPatternCount,
  defaultNegativeMarking,
  onClose,
  onStart,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [preset, setPreset] = useState<MockPreset>('QUICK_30');
  const [moduleId, setModuleId] = useState<string>(modules[0]?.id ?? 'A');
  const [durationMin, setDurationMin] = useState<number>(60);
  const [negativeMarking, setNegativeMarking] = useState<boolean>(defaultNegativeMarking);

  useEffect(() => {
    setNegativeMarking(defaultNegativeMarking);
  }, [defaultNegativeMarking, open]);

  useEffect(() => {
    if (preset === 'FULL_60') setDurationMin(120);
    else if (preset === 'QUICK_30') setDurationMin(60);
    else if (preset === 'MODULE') setDurationMin(55);
    else setDurationMin(40);
  }, [preset]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clamped = Math.max(5, Math.min(240, Number(durationMin) || 60));
    onStart(preset, moduleId, clamped, negativeMarking);
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby="mock-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="modal-inner">
        <header className="modal-header">
          <div>
            <p className="drawer-eyebrow">Timed CBT Simulation</p>
            <h2 id="mock-dialog-title" className="drawer-title">
              Start Timed Mock Test
            </h2>
          </div>
          <button type="button" className="btn btn-icon" aria-label="Close mock setup" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="modal-body">
          <fieldset className="preset-fieldset">
            <legend className="options-legend">Choose sprint paper</legend>
            <label className={`preset-card ${preset === 'FULL_60' ? 'preset-active' : ''}`}>
              <input
                type="radio"
                name="mock-preset"
                value="FULL_60"
                checked={preset === 'FULL_60'}
                onChange={() => setPreset('FULL_60')}
              />
              <div>
                <strong>Full JAM-Style Paper (60 Qs)</strong>
                <span>30 MCQ · 10 MSQ · 20 NAT · 120 min default</span>
              </div>
            </label>
            <label className={`preset-card ${preset === 'QUICK_30' ? 'preset-active' : ''}`}>
              <input
                type="radio"
                name="mock-preset"
                value="QUICK_30"
                checked={preset === 'QUICK_30'}
                onChange={() => setPreset('QUICK_30')}
              />
              <div>
                <strong>Quick Mixed Drill (30 Qs)</strong>
                <span>12 MCQ · 8 MSQ · 10 NAT · 60 min default</span>
              </div>
            </label>
            <label className={`preset-card ${preset === 'MODULE' ? 'preset-active' : ''}`}>
              <input
                type="radio"
                name="mock-preset"
                value="MODULE"
                checked={preset === 'MODULE'}
                onChange={() => setPreset('MODULE')}
              />
              <div>
                <strong>Single Module Sprint</strong>
                <span>All questions in one module (A–F)</span>
              </div>
            </label>
            <label className={`preset-card ${preset === 'WEAK_PATTERNS' ? 'preset-active' : ''}`}>
              <input
                type="radio"
                name="mock-preset"
                value="WEAK_PATTERNS"
                checked={preset === 'WEAK_PATTERNS'}
                onChange={() => setPreset('WEAK_PATTERNS')}
              />
              <div>
                <strong>Weak-Pattern Recovery Queue</strong>
                <span>
                  {weakPatternCount > 0
                    ? `Pulls up to 25 Qs from your ${weakPatternCount} weak pattern(s)`
                    : 'Uses first 20 Qs until mistakes are recorded'}
                </span>
              </div>
            </label>
          </fieldset>

          {preset === 'MODULE' ? (
            <div className="form-field">
              <label htmlFor="mock-module">Select Module</label>
              <select
                id="mock-module"
                value={moduleId}
                onChange={(e) => setModuleId(e.target.value)}
              >
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    Module {m.id}: {m.title} ({m.questionRange})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="form-field">
            <label htmlFor="mock-duration">Duration (minutes)</label>
            <input
              id="mock-duration"
              type="number"
              min={5}
              max={240}
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
            />
          </div>

          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={negativeMarking}
              onChange={(e) => setNegativeMarking(e.target.checked)}
            />
            <span>Apply JAM MS negative marking (−1/3 for 1m MCQ, −2/3 for 2m MCQ)</span>
          </label>

          <footer className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <Timer size={16} aria-hidden="true" />
              <span>Start Timer</span>
            </button>
          </footer>
        </form>
      </div>
    </dialog>
  );
};
