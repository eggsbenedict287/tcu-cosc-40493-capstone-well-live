import React, { useRef, useState } from 'react';
import { IonModal } from '@ionic/react';
import type { AssessmentAnswer, AssessmentItem } from '../api';
import { convertHeight, heightPreview, HeightUnit, readHeight } from '../height';
import './HeightField.css';

interface Props {
  item: AssessmentItem;
  answer?: AssessmentAnswer;
  errorId?: string;
  onChange: (answer: AssessmentAnswer) => void;
}

export default function HeightField({ item, answer, errorId, onChange }: Props) {
  const [alternateUnit, setAlternateUnit] = useState<HeightUnit | null>(null);
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<number | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const nearHeight = useRef<HTMLInputElement>(null);
  const height = readHeight(answer?.value, answer?.unit);
  const unit = alternateUnit ?? answer?.unit ?? '';
  const alternate = alternateUnit && height ? convertHeight(height, alternateUnit) : undefined;
  const value = alternate?.displayValue ?? answer?.value ?? '';
  const description = [errorId, alternate && 'height-save-note'].filter(Boolean).join(' ') || undefined;
  const validation = { 'aria-invalid': errorId ? true : undefined, 'aria-describedby': description };

  function changeUnit(next: string) {
    setAlternateUnit(null);
    if (next === answer?.unit) return;
    if (height && (next === 'cm' || next === 'in')) {
      const converted = convertHeight(height, next);
      if (!converted.exact || !readHeight(converted.displayValue, next)) {
        setAlternateUnit(next);
        return;
      }
      onChange({ value: converted.displayValue, unit: next });
    } else {
      onChange({ value, unit: next });
    }
  }

  const pickerUnit = unit === 'cm' ? 'cm' : 'in';
  const maxInches = pickerUnit === 'cm' ? Math.floor(999999999999 / 254) : 9999999999;
  const nearest = height ? Math.round(convertHeight(height, 'in').hundredths / 100) : 60;
  const anchor = Math.max(1, Math.min(nearest, maxInches));
  const start = anchor <= 96 ? 1 : Math.min(anchor - 36, maxInches - 72);
  const end = Math.min(maxInches, Math.max(96, anchor + 36));

  function apply() {
    if (selection === null) return;
    const selected = convertHeight({ hundredths: selection * 100, unit: 'in' }, pickerUnit);
    setAlternateUnit(null);
    onChange({ value: selected.displayValue, unit: pickerUnit });
    setOpen(false);
  }

  return (
    <>
      {/* Preserve incomplete decimals for section validation. A number input exposes them as blank. */}
      <input type="text" inputMode="decimal" autoComplete="off" aria-label={item.question}
        value={value} {...validation} onChange={event => {
          setAlternateUnit(null);
          onChange({ value: event.target.value, unit });
        }} />
      <label>Unit
        <select aria-label={`${item.question} unit`} value={unit} {...validation}
          onChange={event => changeUnit(event.target.value)}>
          <option value="" disabled={Boolean(height)}>Select a unit</option>
          {item.units.map(option => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>
      {height && <p className="wl-height-preview" aria-live="polite">{heightPreview(height)}</p>}
      {alternate && <p className="wl-height-note" id="height-save-note" role="status">
        {alternateUnit === 'in' && !alternate.exact ? 'Inches shown approximately.' : 'Converted display.'} Your exact entry, {answer?.value} {answer?.unit}, will be saved unless you edit the value.
      </p>}
      <button type="button" ref={trigger} className="wl-button wl-button--outline" aria-haspopup="dialog"
        onClick={() => { setSelection(null); setOpen(true); }}>Choose height</button>
      <IonModal isOpen={open} className="wl-height-modal" aria-labelledby="height-picker-title"
        onDidPresent={() => {
          nearHeight.current?.focus({ preventScroll: true });
          nearHeight.current?.scrollIntoView({ block: 'center' });
        }}
        onDidDismiss={() => {
          setOpen(false);
          // Ionic finishes releasing its focus trap after the dismissal event.
          requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
        }}>
        <div className="wl-height-picker">
          <h2 id="height-picker-title">Choose height</h2>
          <p>Choose a whole inch, then apply it in {pickerUnit === 'cm' ? 'centimeters' : 'inches'}.</p>
          <div role="radiogroup" aria-label="Height choices" className="wl-height-list">
            {open && Array.from({ length: end - start + 1 }, (_, offset) => {
              const inches = start + offset;
              return (
                <label key={inches}>
                  <input type="radio" name="height-choice" value={inches} checked={selection === inches}
                    ref={inches === anchor ? nearHeight : undefined} tabIndex={(selection ?? anchor) === inches ? 0 : -1}
                    onChange={() => setSelection(inches)} />
                  {heightPreview({ hundredths: inches * 100, unit: 'in' })}
                </label>
              );
            })}
          </div>
          <div className="wl-height-actions">
            <button type="button" className="wl-button wl-button--outline" onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="wl-button" disabled={selection === null} onClick={apply}>Apply height</button>
          </div>
        </div>
      </IonModal>
    </>
  );
}
