import React from 'react';
import type * as MockReact from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ApiError, getAssessmentForm, getCurrentMember, getSavedAssessment, login, logout, submitAssessment, updateAssessment, validateSection } from '../api';
import { loadMemberHome } from '../memberHome';
import Home from './Home';

jest.mock('../api', () => ({ ...jest.createMockFromModule<typeof import('../api')>('../api'),
  ApiError: jest.requireActual('../api').ApiError }));
jest.mock('../memberHome');
jest.mock('../components/ArticleLibrary', () => ({ __esModule: true,
  default: ({ answers }: { answers: Record<string, { status: string }> | null }) =>
    <div>Article state: {answers === null ? 'unavailable' : answers.sleep_problems?.status ?? 'general'}</div> }));

// Keep Ionic layout out of component logic tests; verify the real scrollToTop contract.
jest.mock('@ionic/react', () => {
  const mockReact = jest.requireActual<typeof import('react')>('react');
  interface MockContainerProps {
    children?: MockReact.ReactNode;
  }
  interface MockContentHandle {
    scrollToTop: () => Promise<void>;
  }
  const container = (props: MockContainerProps) => mockReact.createElement('div', {}, props.children);
  const content = mockReact.forwardRef<MockContentHandle, MockContainerProps>(function MockIonContent(props, ref) {
    const element = mockReact.useRef<HTMLDivElement>(null);
    mockReact.useImperativeHandle(ref, () => ({ scrollToTop: () => {
      const node = element.current;
      if (!node) throw new Error('Mock Ionic content is not mounted');
      node.setAttribute('data-scroll-count', String(Number(node.getAttribute('data-scroll-count') ?? 0) + 1));
      return Promise.resolve();
    } }));
    return mockReact.createElement('div', { ref: element, 'data-testid': 'ion-content' }, props.children);
  });
  return {
    IonPage: container, IonHeader: container, IonToolbar: container, IonTitle: container,
    IonText: container,
    IonContent: content,
    IonModal: ({ isOpen, children }: MockContainerProps & { isOpen: boolean }) =>
      isOpen ? mockReact.createElement('div', { role: 'dialog' }, children) : null,
    IonLoading: () => null,
    IonButton: (props: MockReact.ButtonHTMLAttributes<HTMLButtonElement>) => mockReact.createElement('button', {
      onClick: props.onClick, disabled: props.disabled, type: props.type ?? 'button',
    }, props.children),
  };
});

const member = { identity: { mode: 'ANONYMOUS' as const, anonymousHandle: 'Anonymous test' }, memberId: 'member', email: 'member@example.test', firstName: 'Elijah', lastName: 'Johnston' };
const form = { version: 1, explanation: 'Optional', sections: [
  { id: 'first', title: 'First section', items: [] },
  { id: 'second', title: 'Second section', items: [] },
] };

beforeEach(() => {
  jest.clearAllMocks();
  (getCurrentMember as jest.Mock).mockResolvedValue(member);
  (validateSection as jest.Mock).mockResolvedValue({ valid: true });
});

test('refresh restores saved answers and name directly to the article home', async () => {
  (loadMemberHome as jest.Mock).mockResolvedValue({ form: null, saved: {
    completedAt: '2026-11-17T20:00:00Z', answers: { sleep_problems: { status: 'CONCERN' } }, sectionFollowUps: {},
  } });
  render(<Home />);
  expect(await screen.findByRole('heading', { name: 'Welcome, Elijah Johnston!' })).toBeInTheDocument();
  expect(screen.getByText('Article state: CONCERN')).toBeInTheDocument();
  expect(screen.queryByText('First section')).not.toBeInTheDocument();
});

test('each next/back section and the review screen resets the Ionic scroll position', async () => {
  (loadMemberHome as jest.Mock).mockResolvedValue({ saved: null, form });
  render(<Home />);
  fireEvent.click(await screen.findByRole('button', { name: 'Begin assessment' }));
  await screen.findByRole('heading', { name: 'First section' });
  const count = () => Number(screen.getByTestId('ion-content').getAttribute('data-scroll-count'));
  await waitFor(() => expect(count()).toBeGreaterThan(0));
  let before = count();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { name: 'Second section' });
  await waitFor(() => expect(count()).toBeGreaterThan(before));
  before = count();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  await screen.findByRole('heading', { name: 'First section' });
  await waitFor(() => expect(count()).toBeGreaterThan(before));
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { name: 'Second section' });
  before = count();
  fireEvent.click(screen.getByRole('button', { name: 'Review answers' }));
  await screen.findByRole('heading', { name: 'Review your answers' });
  await waitFor(() => expect(count()).toBeGreaterThan(before));
});

test('failed restoration offers retry and never displays a new questionnaire', async () => {
  (loadMemberHome as jest.Mock).mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ saved: null, form });
  render(<Home />);
  await screen.findByRole('heading', { name: 'Could not restore your account' });
  expect(screen.getByText('Article state: unavailable')).toBeInTheDocument();
  expect(screen.queryByText('First section')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry restoring account' }));
  expect(await screen.findByRole('button', { name: 'Begin assessment' })).toBeInTheDocument();
});

test('first and last name are requested only when creating an account', async () => {
  (getCurrentMember as jest.Mock).mockResolvedValue(null);
  render(<Home />);
  await screen.findByRole('heading', { name: 'Create your account' });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in instead' }));
  expect(screen.queryByLabelText('First name')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
  expect(screen.getByLabelText('First name')).toBeRequired();
  expect(screen.getByLabelText('Last name')).toBeRequired();
});

test('switching authentication screens discards credentials in both directions', async () => {
  (getCurrentMember as jest.Mock).mockResolvedValue(null);
  const { container } = render(<Home />);
  await screen.findByRole('heading', { name: 'Create your account' });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in instead' }));
  const email = () => container.querySelector('input[id$="-email"]') as HTMLInputElement;
  const password = () => container.querySelector('input[type="password"]') as HTMLInputElement;
  fireEvent.change(email(), { target: { value: 'signin@example.test' } });
  fireEvent.change(password(), { target: { value: 'first-secret' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
  expect(email()).toHaveValue('');
  expect(password()).toHaveValue('');
  fireEvent.change(email(), { target: { value: 'signup@example.test' } });
  fireEvent.change(password(), { target: { value: 'second-secret' } });
  fireEvent.click(screen.getByRole('button', { name: /Sign in/ }));
  expect(email()).toHaveValue('');
  expect(password()).toHaveValue('');
});

test('signing out remounts an empty sign-in form', async () => {
  (getCurrentMember as jest.Mock).mockResolvedValue(null);
  (login as jest.Mock).mockResolvedValue(member);
  let finishLogout!: () => void;
  (logout as jest.Mock).mockReturnValueOnce(new Promise<void>(resolve => { finishLogout = resolve; }));
  (loadMemberHome as jest.Mock).mockResolvedValue({ saved: null, form });
  render(<Home />);
  await screen.findByRole('heading', { name: 'Create your account' });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in instead' }));
  fireEvent.change(screen.getByLabelText('Username or email'), { target: { value: 'member@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'private-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByRole('button', { name: 'Begin assessment' });
  expect(login).toHaveBeenCalledWith('member@example.test', 'private-password');
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  const pending = screen.getByRole('button', { name: 'Signing out…' });
  expect(pending).toBeDisabled();
  expect(pending).toHaveAttribute('aria-busy', 'true');
  fireEvent.click(pending);
  expect(logout).toHaveBeenCalledTimes(1);
  await act(async () => { finishLogout(); });
  await screen.findByRole('heading', { name: 'Sign in' });
  expect(screen.getByLabelText('Username or email')).toHaveValue('');
  expect(screen.getByLabelText('Password')).toHaveValue('');
});

const editForm = { version: 1, explanation: 'Optional', sections: [{ id: 'physical_concerns',
  title: 'Physical concerns', items: [{ id: 'sleep_problems', question: 'Sleep problems', inputType: 'CONCERN',
    options: [{ value: 'CONCERN', label: 'Concern' }, { value: 'NO_CONCERN', label: 'No concern' },
      { value: 'SKIPPED', label: 'Skip' }], units: [], followUpPrompt: null }] }] };
const savedSnapshot = { formVersion: 1, completedAt: '2026-11-17T20:00:00Z', updatedAt: '2026-11-17T20:00:00Z',
  revision: 0, answers: { sleep_problems: { status: 'CONCERN' } }, sectionFollowUps: {} };

async function openSavedAnswers() {
  (loadMemberHome as jest.Mock).mockResolvedValue({ form: null, saved: savedSnapshot });
  (getSavedAssessment as jest.Mock).mockResolvedValue(savedSnapshot);
  (getAssessmentForm as jest.Mock).mockResolvedValue(editForm);
  render(<Home />);
  await screen.findByRole('heading', { name: 'Welcome, Elijah Johnston!' });
  fireEvent.click(screen.getByRole('button', { name: 'Health assessment' }));
  await screen.findByRole('heading', { name: 'Your health assessment' });
}

test('profile and saved answers are accessible from the named sidebar', async () => {
  await openSavedAnswers();
  expect(screen.getByText('Concern')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Profile' }));
  expect(await screen.findByRole('heading', { name: 'My profile' })).toBeInTheDocument();
  expect(screen.getByText('member@example.test')).toBeInTheDocument();
});

test('cancel discards draft answers and leaves the saved feed unchanged', async () => {
  await openSavedAnswers();
  fireEvent.click(screen.getByRole('button', { name: 'Edit answers' }));
  fireEvent.click(screen.getByRole('radio', { name: 'No concern' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel changes' }));
  expect(screen.getByText('Concern')).toBeInTheDocument();
  expect(updateAssessment).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Articles' }));
  expect(await screen.findByText('Article state: CONCERN')).toBeInTheDocument();
});

test('saving an edit updates recommendations only after the successful response', async () => {
  await openSavedAnswers();
  const updated = { ...savedSnapshot, revision: 1, answers: { sleep_problems: { status: 'NO_CONCERN' } } };
  (updateAssessment as jest.Mock).mockResolvedValue(updated);
  fireEvent.click(screen.getByRole('button', { name: 'Edit answers' }));
  fireEvent.click(screen.getByRole('radio', { name: 'No concern' }));
  fireEvent.click(screen.getByRole('button', { name: 'Review answers' }));
  await screen.findByRole('heading', { name: 'Review your answers' });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await screen.findByRole('heading', { name: 'Your health assessment' });
  expect(updateAssessment).toHaveBeenCalledWith(1, expect.any(String), 0,
    { sleep_problems: { status: 'NO_CONCERN' } }, {}, false);
  fireEvent.click(screen.getByRole('button', { name: 'Articles' }));
  expect(await screen.findByText('Article state: NO_CONCERN')).toBeInTheDocument();
});

test('failed saves retain edits for retry while Cancel returns to the previous snapshot', async () => {
  await openSavedAnswers();
  (updateAssessment as jest.Mock).mockRejectedValueOnce(new Error('Temporarily unavailable'));
  fireEvent.click(screen.getByRole('button', { name: 'Edit answers' }));
  fireEvent.click(screen.getByRole('radio', { name: 'No concern' }));
  fireEvent.click(screen.getByRole('button', { name: 'Review answers' }));
  await screen.findByRole('heading', { name: 'Review your answers' });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Temporarily unavailable');
  expect(screen.getByText('No concern')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel changes' }));
  expect(screen.getByText('Concern')).toBeInTheDocument();
});

test('clearing all answers requires explicit confirmation before saving', async () => {
  await openSavedAnswers();
  (updateAssessment as jest.Mock).mockResolvedValue({ ...savedSnapshot, revision: 1,
    answers: { sleep_problems: { status: 'SKIPPED' } } });
  fireEvent.click(screen.getByRole('button', { name: 'Edit answers' }));
  fireEvent.click(screen.getByRole('button', { name: 'Clear all answers' }));
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: /all previously saved answers will be removed/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await screen.findByRole('heading', { name: 'Your health assessment' });
  expect(updateAssessment).toHaveBeenCalledWith(1, expect.any(String), 0, {}, {}, true);
  expect(screen.getByText('Skipped')).toBeInTheDocument();
});

const firstItem = {
  ...editForm.sections[0].items[0], id: 'sensory_reactivity', question: 'First question',
  followUpPrompt: 'Optional detail',
};
const pagedForm = { ...editForm, sections: [
  { ...editForm.sections[0], items: [firstItem, ...editForm.sections[0].items] },
  { id: 'family_relationship_concerns', title: 'Family/Relationship concerns', followUpPrompt: 'Specify concern (optional)',
    items: [{ ...firstItem, id: 'partner', question: 'Partner', followUpPrompt: null }] },
] };

async function beginPagedAssessment() {
  (loadMemberHome as jest.Mock).mockResolvedValue({ saved: null, form: pagedForm });
  render(<Home />);
  fireEvent.click(await screen.findByRole('button', { name: 'Begin assessment' }));
}

async function clickButton(name: string) {
  const button = await screen.findByRole('button', { name });
  await act(async () => { fireEvent.click(button); });
}

test('page navigation retains a concern and its follow-up and validates the entire section once', async () => {
  await beginPagedAssessment();
  fireEvent.click(screen.getByRole('radio', { name: 'Concern' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Example' } });
  await clickButton('Continue');
  expect(screen.getByText(/Section 1 of 2 .* Page 2 of 2/)).toBeInTheDocument();
  expect(screen.queryByText('First question')).not.toBeInTheDocument();
  expect(validateSection).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Physical concerns' })).toHaveFocus());
  await clickButton('Back');
  expect(screen.getByRole('textbox')).toHaveValue('Example');
  await clickButton('Continue');
  fireEvent.click(screen.getByRole('radio', { name: 'No concern' }));
  await clickButton('Continue');
  expect(await screen.findByText('Partner')).toBeInTheDocument();
  expect(validateSection).toHaveBeenCalledWith(1, 'physical_concerns', {
    sensory_reactivity: { status: 'CONCERN', followUpText: 'Example' }, sleep_problems: { status: 'NO_CONCERN' },
  }, {});
});

test('Profile returns to the same questionnaire page or review with the draft intact', async () => {
  await beginPagedAssessment();
  fireEvent.click(screen.getByRole('radio', { name: 'Concern' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Draft detail' } });
  await clickButton('Continue');
  await clickButton('My profile');
  expect(screen.queryByText('Sleep problems')).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('heading', { name: 'My profile' })).toHaveFocus());
  await clickButton('Back to assessment');
  expect(screen.getByText(/Page 2 of 2/)).toBeInTheDocument();
  await clickButton('Back');
  expect(screen.getByRole('textbox')).toHaveValue('Draft detail');
  await clickButton('Continue');
  await clickButton('Continue');
  await clickButton('Review answers');
  await clickButton('My profile');
  expect(screen.queryByRole('heading', { name: 'Review your answers' })).not.toBeInTheDocument();
  await clickButton('Back to assessment');
  expect(screen.getByRole('heading', { name: 'Review your answers' })).toBeInTheDocument();
  expect(submitAssessment).not.toHaveBeenCalled();
});

test('server validation opens the earlier page and associates the error with its question', async () => {
  await beginPagedAssessment();
  await clickButton('Continue');
  (validateSection as jest.Mock).mockRejectedValueOnce(new ApiError('Check your answers.',
    { 'answers.sensory_reactivity.value': 'Enter a short answer.' }, 422, 'VALIDATION_FAILED'));
  await clickButton('Continue');
  const group = await screen.findByRole('group', { name: 'First question' });
  await waitFor(() => expect(group).toHaveFocus());
  expect(group).toHaveAccessibleDescription('Enter a short answer.');
  expect(submitAssessment).not.toHaveBeenCalled();
});

test('editing from review removes an inapplicable family follow-up from review and submission', async () => {
  await beginPagedAssessment();
  await clickButton('Continue');
  await clickButton('Continue');
  await screen.findByRole('group', { name: 'Partner' });
  fireEvent.click(screen.getByRole('radio', { name: 'Concern' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Family detail' } });
  await clickButton('Review answers');
  fireEvent.click(await screen.findByText('Family/Relationship concerns', { selector: 'summary' }));
  expect(screen.getByText(/Family detail/)).toBeInTheDocument();
  await clickButton('Edit Family/Relationship concerns, page 1');
  expect(screen.getByRole('textbox')).toHaveValue('Family detail');
  fireEvent.click(screen.getByRole('radio', { name: 'Skip' }));
  expect(screen.queryByRole('textbox')).toBeNull();
  await clickButton('Return to review');
  await screen.findByRole('heading', { name: 'Review your answers' });
  expect(screen.queryByText(/Family detail/)).toBeNull();
  (submitAssessment as jest.Mock).mockResolvedValueOnce({ completedAt: savedSnapshot.completedAt });
  await clickButton('Submit assessment');
  await screen.findByRole('heading', { name: 'Assessment submitted' });
  expect(submitAssessment).toHaveBeenCalledWith(1, expect.any(String), { partner: { status: 'SKIPPED' } }, {});
});

test('a completely unanswered assessment reaches review and saves only on confirmation', async () => {
  await beginPagedAssessment();
  await clickButton('Continue');
  await clickButton('Continue');
  await clickButton('Review answers');
  expect(submitAssessment).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Physical concerns', { selector: 'summary' }));
  expect(screen.getAllByText('Skipped').length).toBeGreaterThanOrEqual(2);
  (submitAssessment as jest.Mock).mockResolvedValueOnce({ completedAt: savedSnapshot.completedAt });
  await clickButton('Submit assessment');
  expect(submitAssessment).toHaveBeenCalledWith(1, expect.any(String), {}, {});
});

test('final validation from review routes to the affected page and allows a direct return', async () => {
  await beginPagedAssessment();
  await clickButton('Continue');
  await clickButton('Continue');
  await clickButton('Review answers');
  (submitAssessment as jest.Mock).mockRejectedValueOnce(new ApiError('Check your answers.',
    { 'answers.sleep_problems.status': 'Choose an available response.' }, 422, 'VALIDATION_FAILED'));
  await clickButton('Submit assessment');
  const group = await screen.findByRole('group', { name: 'Sleep problems' });
  await waitFor(() => expect(group).toHaveFocus());
  fireEvent.click(screen.getByRole('radio', { name: 'No concern' }));
  await clickButton('Return to review');
  expect(screen.getByRole('heading', { name: 'Review your answers' })).toBeInTheDocument();
});

const heightForm = { version: 2, explanation: 'Optional', sections: [{ id: 'review_of_systems',
  title: 'Review of Systems', items: [{ id: 'height', question: 'Height', inputType: 'NUMBER', units: ['cm', 'in'],
    options: [], validationHint: null, followUpPrompt: null }] }] };

async function beginHeight() {
  (loadMemberHome as jest.Mock).mockResolvedValue({ saved: null, form: heightForm });
  render(<Home />);
  await clickButton('Begin assessment');
}

test('height stays optional and converts a valid quantity when its unit changes', async () => {
  await beginHeight();
  const input = screen.getByRole('textbox', { name: 'Height' });
  const unit = screen.getByLabelText('Height unit');
  expect(input).toHaveValue('');
  fireEvent.change(unit, { target: { value: 'in' } });
  expect(input).toHaveValue('');
  fireEvent.change(input, { target: { value: '60' } });
  expect(screen.getByText('5 ft 0 in · 152.4 cm')).toBeInTheDocument();
  fireEvent.change(unit, { target: { value: 'cm' } });
  expect(input).toHaveValue('152.4');
  await clickButton('Review answers');
  expect(validateSection).toHaveBeenCalledWith(2, 'review_of_systems', { height: { value: '152.4', unit: 'cm' } }, {});
});

test('height picker anchors near the entry and applies only an explicit confirmed choice', async () => {
  await beginHeight();
  const input = screen.getByRole('textbox', { name: 'Height' });
  fireEvent.change(input, { target: { value: '160' } });
  fireEvent.change(screen.getByLabelText('Height unit'), { target: { value: 'cm' } });
  await clickButton('Choose height');
  const near = screen.getByRole('radio', { name: '5 ft 3 in · 160.02 cm' });
  expect(near).toHaveAttribute('tabindex', '0');
  expect(near).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'Apply height' })).toBeDisabled();
  fireEvent.click(near);
  await clickButton('Cancel');
  expect(input).toHaveValue('160');
  await clickButton('Choose height');
  expect(screen.getByRole('button', { name: 'Apply height' })).toBeDisabled();
  fireEvent.click(screen.getByRole('radio', { name: '5 ft 0 in · 152.4 cm' }));
  await clickButton('Apply height');
  expect(input).toHaveValue('152.4');
  expect(screen.getByLabelText('Height unit')).toHaveValue('cm');
});

test('restored fractional height survives picker cancellation and an inexact unit switch during editing', async () => {
  const saved = { ...savedSnapshot, formVersion: 2, answers: { height: { value: '60.25', unit: 'in' } } };
  (loadMemberHome as jest.Mock).mockResolvedValue({ form: null, saved });
  (getSavedAssessment as jest.Mock).mockResolvedValue(saved);
  (getAssessmentForm as jest.Mock).mockResolvedValue(heightForm);
  (updateAssessment as jest.Mock).mockResolvedValue(saved);
  render(<Home />);
  await clickButton('Health assessment');
  await clickButton('Edit answers');
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeDisabled();
  await clickButton('Choose height');
  await clickButton('Cancel');
  expect(screen.getByRole('textbox', { name: 'Height' })).toHaveValue('60.25');
  fireEvent.change(screen.getByLabelText('Height unit'), { target: { value: 'cm' } });
  expect(screen.getByRole('textbox', { name: 'Height' })).toHaveValue('153.035');
  expect(screen.getByRole('textbox', { name: 'Height' })).toHaveAccessibleDescription(expect.stringContaining('60.25 in, will be saved'));
  await clickButton('Review answers');
  await clickButton('Save changes');
  expect(updateAssessment).toHaveBeenCalledWith(2, expect.any(String), 0, saved.answers, {}, false);
});

test('sign-out stays disabled until a pending assessment save settles', async () => {
  await beginHeight();
  await clickButton('Review answers');
  let finishSave!: () => void;
  (submitAssessment as jest.Mock).mockReturnValueOnce(new Promise(resolve => {
    finishSave = () => resolve({ completedAt: savedSnapshot.completedAt });
  }));
  await clickButton('Submit assessment');
  const signOut = screen.getByRole('button', { name: 'Sign out' });
  expect(signOut).toBeDisabled();
  fireEvent.click(signOut);
  expect(logout).not.toHaveBeenCalled();
  await act(async () => { finishSave(); });
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled();
});

test('an unfinished numeric height is retained for validation instead of becoming a skipped answer', async () => {
  await beginHeight();
  const height = screen.getByRole('textbox', { name: 'Height' });
  fireEvent.change(screen.getByLabelText('Height unit'), { target: { value: 'in' } });
  fireEvent.change(height, { target: { value: '1e' } });
  (validateSection as jest.Mock).mockRejectedValueOnce(new ApiError('Check your answers.',
    { 'answers.height.value': 'Enter a positive number with at most 2 decimal places.' }, 422, 'VALIDATION_FAILED'));
  await clickButton('Review answers');
  expect(validateSection).toHaveBeenCalledWith(2, 'review_of_systems', { height: { value: '1e', unit: 'in' } }, {});
  expect(height).toHaveValue('1e');
  expect(height).toHaveAccessibleDescription('Enter a positive number with at most 2 decimal places.');
  expect(submitAssessment).not.toHaveBeenCalled();
});

test('restoring an Other selection keeps its follow-up labelled in the saved assessment', async () => {
  const saved = { ...savedSnapshot, answers: { language: { value: 'OTHER', followUpText: 'Example' } } };
  const item = { id: 'language', question: 'Language', inputType: 'SELECT',
    options: [{ value: 'OTHER', label: 'Other', requiresShortAnswer: true }], followUpPrompt: null };
  const section = { id: 'review_of_systems', title: 'Review of Systems', items: [item] };
  (loadMemberHome as jest.Mock).mockResolvedValue({ form: null, saved });
  (getSavedAssessment as jest.Mock).mockResolvedValue(saved);
  (getAssessmentForm as jest.Mock).mockResolvedValue({ ...editForm, sections: [section] });
  render(<Home />);
  await clickButton('Health assessment');
  expect(await screen.findByText('Please specify: Example')).toBeInTheDocument();
});
