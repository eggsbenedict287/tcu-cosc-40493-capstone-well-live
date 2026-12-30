import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ApiError } from '../api';
import ProfileIdentity from './ProfileIdentity';

test('failed save keeps the draft as text, cancel restores the saved identity, and retry can save', async () => {
  const identity = { mode: 'NAMED' as const, displayName: 'Saved', anonymousHandle: 'Anonymous test' };
  const onSave = jest.fn()
    .mockRejectedValueOnce(new ApiError('That display name is already in use.', { displayName: 'Choose another name.' }))
    .mockResolvedValueOnce({ ...identity, mode: 'ANONYMOUS', displayName: undefined });
  const { container } = render(<ProfileIdentity identity={identity} busy={false} onSave={onSave} />);
  const field = screen.getByLabelText('Display name');
  fireEvent.change(field, { target: { value: '<b>Fresh</b>' } });
  expect(screen.getByText('<b>Fresh</b>')).toBeVisible();
  expect(container.querySelector('b')).toBeNull();
  fireEvent.click(screen.getByText('Save display identity'));
  expect(await screen.findByRole('alert')).toHaveTextContent('already in use');
  expect(field).toHaveValue('<b>Fresh</b>');
  fireEvent.click(screen.getByText('Cancel'));
  expect(field).toHaveValue('Saved');
  fireEvent.click(screen.getByRole('radio', { name: 'Anonymous' }));
  expect(screen.getByText('Anonymous test')).toBeVisible();
  expect(onSave).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText('Save display identity'));
  expect(await screen.findByText('Display identity saved.')).toBeVisible();
  expect(onSave).toHaveBeenLastCalledWith({ mode: 'ANONYMOUS' });
  expect(screen.queryByLabelText('Display name')).not.toBeInTheDocument();
});
