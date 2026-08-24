// Grading logic for each question type, kept separate from the UI so it can be
// unit-tested and reused (e.g. server-side when this moves to Firestore).

function normalizeText(value, caseSensitive) {
  const trimmed = String(value ?? "").trim();
  return caseSensitive ? trimmed : trimmed.toLowerCase();
}

// Returns true when `answer` correctly answers `question`.
// The shape of `answer` depends on the question type:
//   multiple-choice -> option id (string)
//   true-false      -> boolean
//   free-text       -> typed string
export function isCorrect(question, answer) {
  switch (question.type) {
    case "multiple-choice":
      return answer === question.correctOptionId;

    case "true-false":
      return answer === question.correctAnswer;

    case "free-text": {
      if (answer == null) return false;
      const given = normalizeText(answer, question.caseSensitive);
      return question.acceptedAnswers.some(
        (accepted) => normalizeText(accepted, question.caseSensitive) === given,
      );
    }

    default:
      return false;
  }
}

// Scores a whole quiz given a map of questionId -> answer.
// Returns totals plus a per-question breakdown.
export function scoreQuiz(quiz, answers) {
  const results = quiz.questions.map((question) => {
    const answer = answers[question.id];
    const correct = isCorrect(question, answer);
    return {
      questionId: question.id,
      correct,
      pointsEarned: correct ? question.points : 0,
      pointsPossible: question.points,
    };
  });

  const totalPossible = results.reduce((sum, r) => sum + r.pointsPossible, 0);
  const totalEarned = results.reduce((sum, r) => sum + r.pointsEarned, 0);
  const correctCount = results.filter((r) => r.correct).length;

  return {
    results,
    correctCount,
    questionCount: quiz.questions.length,
    totalEarned,
    totalPossible,
    percentage: totalPossible ? Math.round((totalEarned / totalPossible) * 100) : 0,
  };
}
