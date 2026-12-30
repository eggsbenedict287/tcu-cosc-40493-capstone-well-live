import React from 'react';
import { IdentityChoice } from '../api';

interface Props {
  choice: IdentityChoice;
  onChange: (value: IdentityChoice) => void;
  disabled: boolean;
  anonymousHandle?: string;
  fieldError?: string;
}

export default function IdentityFields({ choice, onChange, disabled, anonymousHandle, fieldError }: Props) {
  return (
    <fieldset disabled={disabled} className="wl-identity-fields">
      <legend>How you appear to other members</legend>
      <p>Your first and last name, email, and sign-in username stay private.</p>
      <label className="wl-identity-option"><input type="radio" name="display-mode" checked={choice.mode === 'ANONYMOUS'}
        onChange={() => onChange({ mode: 'ANONYMOUS' })} /> Anonymous</label>
      <label className="wl-identity-option"><input type="radio" name="display-mode" checked={choice.mode === 'NAMED'}
        onChange={() => onChange({ mode: 'NAMED', displayName: '' })} /> Use a display name</label>
      {choice.mode === 'NAMED' && <div className="wl-auth-field">
        <label htmlFor="display-name">Display name</label>
        <input id="display-name" autoComplete="off" required value={choice.displayName}
          aria-invalid={fieldError ? true : undefined} aria-describedby="display-hint"
          onChange={event => onChange({ mode: 'NAMED', displayName: event.target.value })} />
        <small id="display-hint">{fieldError || 'Choose a name of up to 40 characters. Leave out contact details.'}</small>
      </div>}
      <p className="wl-identity-preview"><strong>Identity preview</strong><br />
        {choice.mode === 'NAMED' ? (choice.displayName.trim() || 'Enter a display name')
          : (anonymousHandle || 'Anonymous · Your handle is assigned when you join.')}</p>
    </fieldset>
  );
}
