/** Scores a quiz: how many questions are answered, and how many of the answers are correct. */
export function scoreQuiz(
  questions: { id: string; answer: number }[],
  answers: Record<string, number>,
) {
  const total = questions.length;
  const answered = questions.filter((q) => answers[q.id] !== undefined).length;
  const correct = questions.filter((q) => answers[q.id] === q.answer).length;
  return {
    total,
    answered,
    correct,
    complete: total > 0 && answered === total,
    percent: total ? Math.round((correct / total) * 100) : 0,
  };
}
