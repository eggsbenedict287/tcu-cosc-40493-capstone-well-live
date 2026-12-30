import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import ArticleLibrary from './ArticleLibrary';

test('opens a scrollable overview and returns to the article list', () => {
  render(<ArticleLibrary answers={{ sleep_problems: { status: 'CONCERN' } }} />);
  expect(screen.getByRole('heading', { name: 'Explore wellness articles' })).toBeInTheDocument();
  expect(screen.queryByText(/Demo library|Content and topic matching awaiting team review/i)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Read overview: Healthy Sleep' }));
  expect(screen.queryByText(/Demo library|Content and topic matching awaiting team review/i)).toBeNull();
  const detail = screen.getByRole('article');
  expect(within(detail).getByRole('heading', { name: 'Healthy Sleep' })).toHaveFocus();
  const source = within(detail).getByRole('link', { name: /Open original resource/ });
  expect(source).toHaveAttribute('href', 'https://medlineplus.gov/healthysleep.html');
  expect(source).toHaveAttribute('referrerpolicy', 'no-referrer');
  expect(source).toHaveAttribute('target', '_blank');
  expect(source).toHaveAttribute('rel', 'noopener noreferrer');
  expect(within(detail).getByText(/leaving Well Live/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Back to articles/ }));
  expect(screen.getByRole('button', { name: 'Read overview: Healthy Sleep' })).toHaveFocus();
});

test('All articles opens by default and For you shows only related articles', () => {
  const { rerender } = render(<ArticleLibrary answers={{ sleep_problems: { status: 'CONCERN' } }} />);
  expect(screen.getByRole('button', { name: 'All articles' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getAllByRole('button', { name: /Read overview:/ })).toHaveLength(4);
  fireEvent.click(screen.getByRole('button', { name: 'For you' }));
  expect(screen.getByRole('status')).toHaveTextContent('Related to topics you selected.');
  expect(screen.getAllByRole('article')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Read overview: Healthy Sleep' }));
  fireEvent.click(screen.getByRole('button', { name: /Back to articles/ }));
  expect(screen.getByRole('button', { name: 'For you' })).toHaveAttribute('aria-pressed', 'true');

  rerender(<ArticleLibrary answers={{ sleep_problems: { status: 'SKIPPED' } }} />);
  expect(screen.getByRole('status')).toHaveTextContent('No related articles were found');
  expect(screen.queryByRole('article')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Browse all articles' }));
  expect(screen.getByRole('button', { name: 'All articles' })).toHaveFocus();
  expect(screen.getAllByRole('article')).toHaveLength(4);
});

test('an assessment load failure leaves the general library available', () => {
  render(<ArticleLibrary answers={null} />);
  expect(screen.getAllByRole('article')).toHaveLength(4);
  fireEvent.click(screen.getByRole('button', { name: 'For you' }));
  expect(screen.getByRole('status')).toHaveTextContent('could not be loaded');
  expect(screen.queryByText(/No related articles were found/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Browse all articles' }));
  expect(screen.getAllByRole('article')).toHaveLength(4);
});
