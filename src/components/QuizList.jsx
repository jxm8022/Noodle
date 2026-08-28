import { useEffect, useState } from "react";
import { loadQuiz } from "../lib/loadTrivia.js";
import { slotCount } from "../lib/session.js";

const ALL = {}; // empty filter = no restriction

// Counts are computed from the quiz data (facts collapse to one question per
// run), so this list always matches the setup screen and can't drift.
export default function QuizList({ pack, onSelect, onSelectWhole, onBack }) {
  const [counts, setCounts] = useState(null); // { [quizId]: number }

  useEffect(() => {
    let cancelled = false;
    setCounts(null);
    Promise.all(
      pack.quizzes.map((q) =>
        loadQuiz(q.file).then((data) => [q.id, slotCount(data.questions, ALL)]),
      ),
    )
      .then((entries) => !cancelled && setCounts(Object.fromEntries(entries)))
      .catch(() => !cancelled && setCounts({}));
    return () => {
      cancelled = true;
    };
  }, [pack]);

  const total =
    counts && Object.values(counts).reduce((sum, n) => sum + n, 0);
  const label = (n) =>
    n == null ? "..." : `${n} ${n === 1 ? "question" : "questions"}`;

  return (
    <div>
      <div className="progress-row">
        <button className="btn ghost" onClick={onBack}>
          &larr; Packs
        </button>
        <span>
          {pack.emoji ? `${pack.emoji} ` : ""}
          {pack.title}
        </span>
      </div>

      {pack.quizzes.length > 1 && (
        <button className="quiz-button whole-pack" onClick={onSelectWhole}>
          <span>
            <span className="title">Play the whole pack</span>
            <span className="meta">
              All {pack.quizzes.length} quizzes &middot; {label(total)}
            </span>
          </span>
          <span className="badge">All</span>
        </button>
      )}

      {pack.quizzes.map((quiz) => (
        <button
          key={quiz.id}
          className="quiz-button"
          onClick={() => onSelect(quiz)}
        >
          <span>
            <span className="title">
              {quiz.emoji ? `${quiz.emoji} ` : ""}
              {quiz.title}
            </span>
            <span className="meta">
              {quiz.description ? `${quiz.description} \u00b7 ` : ""}
              {label(counts?.[quiz.id])}
            </span>
          </span>
          <span className="badge">Quiz</span>
        </button>
      ))}
    </div>
  );
}
