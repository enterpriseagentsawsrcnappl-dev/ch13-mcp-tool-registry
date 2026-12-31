import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LearnPage } from './LearnPage';
import { QUESTIONS } from '../../content/quizzes';

const LETTERS = ['A', 'B', 'C', 'D'];

describe('Check My Understanding', () => {
  it('shows an explanation after an answer and reveals the score at the end', () => {
    render(<MemoryRouter><LearnPage /></MemoryRouter>);
    const first = QUESTIONS[0];
    fireEvent.click(screen.getByRole('button', { name: `${LETTERS[0]}. ${first.options[0]}` }));
    expect(screen.getByRole('note')).toHaveTextContent(first.explanation);

    for (const q of QUESTIONS.slice(1)) {
      fireEvent.click(screen.getByRole('button', { name: `${LETTERS[q.answer]}. ${q.options[q.answer]}` }));
    }
    expect(screen.getByText(/of \d+ correct/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry the quiz' })).toBeInTheDocument();
  });

  it('has at least seven questions', () => {
    render(<MemoryRouter><LearnPage /></MemoryRouter>);
    expect(screen.getByText(`Answered 0 of ${QUESTIONS.length}`)).toBeInTheDocument();
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(7);
  });
});
