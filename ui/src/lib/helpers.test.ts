import { describe, expect, it } from 'vitest';
import { scoreQuiz } from './helpers';

describe('scoreQuiz', () => {
  const qs = [{ id: 'a', answer: 1 }, { id: 'b', answer: 0 }];

  it('counts answered and correct answers', () => {
    expect(scoreQuiz(qs, { a: 1 })).toEqual({ total: 2, answered: 1, correct: 1, complete: false, percent: 50 });
  });

  it('is complete when every question is answered', () => {
    const s = scoreQuiz(qs, { a: 0, b: 0 });
    expect(s.complete).toBe(true);
    expect(s.correct).toBe(1);
    expect(s.percent).toBe(50);
  });

  it('handles an empty set', () => {
    expect(scoreQuiz([], {})).toEqual({ total: 0, answered: 0, correct: 0, complete: false, percent: 0 });
  });
});
