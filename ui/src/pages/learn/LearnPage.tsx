import { useState } from 'react';
import { Card, PageHeader } from '../../components/ui';
import { QUESTIONS } from '../../content/quizzes';
import { scoreQuiz } from '../../lib/helpers';

const LETTERS = ['A', 'B', 'C', 'D'];

/** Check My Understanding: one quiz, one answer per question, feedback after each answer. */
export function LearnPage() {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const total = QUESTIONS.length;
  const score = scoreQuiz(QUESTIONS, answers);

  const choose = (questionId: string, index: number) => {
    if (answers[questionId] !== undefined) return;
    setAnswers({ ...answers, [questionId]: index });
  };

  return (
    <>
      <PageHeader
        eyebrow="Check My Understanding"
        title="Learn"
        subtitle={`${total} questions on the gateway, the manifest, the call record and the tests. Each one can be answered from this project's code or README.`}
      />
      <Card title="Quiz" delay={0} aside={<span className="small muted">{total} questions</span>}>
        <div className="small muted" style={{ marginBottom: 6 }}>Answered {score.answered} of {total}</div>
        <div className="quiz-progress" role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={score.answered}>
          <div className="quiz-progress-fill" style={{ width: `${(score.answered / total) * 100}%` }} />
        </div>

        {score.complete && (
          <div className="card enter" style={{ textAlign: 'center', margin: '12px 0 18px' }} aria-live="polite">
            <div className="score-ring">{score.percent}%</div>
            <p>You got <strong>{score.correct}</strong> of {score.total} correct.</p>
            <button type="button" className="btn btn-primary" onClick={() => setAnswers({})}>Retry the quiz</button>
          </div>
        )}

        <ol className="stack" style={{ listStyle: 'none', padding: 0 }}>
          {QUESTIONS.map((q, qi) => {
            const picked = answers[q.id];
            const answered = picked !== undefined;
            return (
              <li key={q.id} className="enter" style={{ animationDelay: `${Math.min(qi, 10) * 50}ms` }}>
                <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
                  <legend style={{ fontWeight: 600, marginBottom: 8 }}>{qi + 1}. {q.question}</legend>
                  {q.options.map((opt, oi) => {
                    const cls = !answered ? '' : oi === q.answer ? 'option-correct' : oi === picked ? 'option-wrong' : '';
                    return (
                      <button
                        key={oi}
                        type="button"
                        className={`option ${cls}`}
                        disabled={answered}
                        onClick={() => choose(q.id, oi)}
                        aria-label={`${LETTERS[oi]}. ${opt}${answered && oi === q.answer ? ' (correct answer)' : ''}`}
                      >
                        <span className="option-letter" aria-hidden="true">{LETTERS[oi]}</span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                  {answered && (
                    <div className="explain" role="note">
                      <strong>{picked === q.answer ? 'Correct.' : 'Not quite.'}</strong> {q.explanation}
                    </div>
                  )}
                </fieldset>
              </li>
            );
          })}
        </ol>
      </Card>
    </>
  );
}
