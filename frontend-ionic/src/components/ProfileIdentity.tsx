import React, { FormEvent, useState } from 'react';
import { ApiError, IdentityChoice, OwnerIdentity } from '../api';
import IdentityFields from './IdentityFields';

function savedChoice(identity: OwnerIdentity): IdentityChoice {
  return identity.mode === 'NAMED'
    ? { mode: 'NAMED', displayName: identity.displayName ?? '' } : { mode: 'ANONYMOUS' };
}

interface Props {
  identity: OwnerIdentity;
  busy: boolean;
  onSave: (choice: IdentityChoice) => Promise<OwnerIdentity>;
}

export default function ProfileIdentity({ identity, busy, onSave }: Props) {
  const [choice, setChoice] = useState(() => savedChoice(identity));
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [notice, setNotice] = useState('');
  const reset = (value: IdentityChoice) => {
    setChoice(value);
    setError('');
    setFieldError('');
    setNotice('');
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    reset(choice);
    try {
      reset(savedChoice(await onSave(choice)));
      setNotice('Display identity saved.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save your display identity. Try again.');
      if (failure instanceof ApiError) setFieldError(failure.fieldErrors.displayName ?? '');
    }
  };
  return <form className="wl-profile-identity" onSubmit={submit}>
    <IdentityFields choice={choice} disabled={busy} anonymousHandle={identity.anonymousHandle}
      onChange={reset} fieldError={fieldError} />
    {identity.mode === 'NAMED' && choice.mode === 'ANONYMOUS' &&
      <p>Saving Anonymous will remove your saved display name.</p>}
    {error && <p className="wl-auth-error" role="alert">{error}</p>}
    <button className="wl-button" disabled={busy} type="submit">Save display identity</button>{' '}
    <button className="wl-button wl-button--outline" disabled={busy} type="button"
      onClick={() => reset(savedChoice(identity))}>Cancel</button>
    <p role="status">{notice}</p>
  </form>;
}
