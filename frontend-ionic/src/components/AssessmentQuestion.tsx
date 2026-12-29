import React from 'react';
import HeightField from './HeightField';
import type { AssessmentAnswer, AssessmentItem, AnswerStatus } from '../api';

interface Props {
  item: AssessmentItem;
  answer?: AssessmentAnswer;
  errors: string[];
  disabled: boolean;
  onChange: (id: string, answer: AssessmentAnswer) => void;
}

export default function AssessmentQuestion({ item, answer, errors, disabled, onChange }: Props) {
  const { id, question, inputType } = item;
  const set = (next: AssessmentAnswer) => onChange(id, next);
  const concern = inputType === 'CONCERN';
  const select = inputType === 'SELECT';
  const height = inputType === 'NUMBER' && id === 'height';
  const otherConcern = concern && answer?.status === 'OTHER';
  const otherSelect = select && item.options.some(option =>
    option.value === answer?.value && option.requiresShortAnswer);
  const optionalPrompt = concern && answer?.status === 'CONCERN' && item.followUpPrompt;
  const errorId = errors.length ? `errors-${id}` : undefined;
  const validation = { 'aria-invalid': errors.length > 0 || undefined, 'aria-describedby': errorId };

  return (
    <fieldset disabled={disabled} className="assessment-card" id={`question-${id}`} tabIndex={-1} aria-describedby={errorId}>
      <legend>{question}</legend>
      {concern && (
        <div className="assessment-options">
          {item.options.map(option => (
            <label key={option.value}>
              <input type="radio" name={id} value={option.value} checked={answer?.status === option.value}
                {...validation} onChange={() => set({ status: option.value as AnswerStatus })} />
              {option.label}
            </label>
          ))}
        </div>
      )}
      {select && (
        <select aria-label={question} value={answer?.value ?? ''} {...validation}
          onChange={event => set({ value: event.target.value })}>
          <option value="">Select an option</option>
          {item.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      )}
      {height && <HeightField item={item} answer={answer} errorId={errorId} onChange={set} />}
      {!concern && !select && !height && (
        <input autoComplete="off" aria-label={question} type={inputType === 'TEXT' ? 'text' : 'number'}
          inputMode={inputType === 'TEXT' ? 'text' : inputType === 'INTEGER' ? 'numeric' : 'decimal'}
          min={inputType === 'INTEGER' ? 0 : undefined} max={inputType === 'INTEGER' ? 150 : undefined}
          step={inputType === 'INTEGER' ? 1 : inputType === 'NUMBER' ? 'any' : undefined}
          value={answer?.value ?? ''} {...validation} onChange={event => set({ ...answer, value: event.target.value })} />
      )}
      {inputType === 'NUMBER' && !height && (
        <label>Unit
          <select aria-label={`${question} unit`} value={answer?.unit ?? ''} {...validation}
            onChange={event => set({ ...answer, unit: event.target.value })}>
            <option value="">Select a unit</option>
            {item.units.map(unit => <option key={unit}>{unit}</option>)}
          </select>
        </label>
      )}
      {(otherConcern || otherSelect || optionalPrompt) && (
        <label>
          {otherConcern ? 'Short answer (required)' : otherSelect ? 'Please specify (required)' : `${optionalPrompt} (optional)`}
          <textarea autoComplete="off" required={otherConcern || otherSelect} maxLength={500} rows={2} {...validation}
            value={(otherConcern ? answer?.value : answer?.followUpText) ?? ''}
            onChange={event => set({ ...answer, [otherConcern ? 'value' : 'followUpText']: event.target.value })} />
        </label>
      )}
      {errorId && <p className="assessment-error" id={errorId}>{errors.join(' ')}</p>}
    </fieldset>
  );
}
