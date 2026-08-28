// A little flavor text keyed off the score.
function verdict(pct) {
  if (pct === 100) return "Flawless. Nothing gets past you.";
  if (pct >= 80) return "Sharp work.";
  if (pct >= 50) return "Not bad. Room to grow.";
  return "Ouch. Give it another go.";
}

import { correctAnswerText } from "../lib/scoring.js";

export default function Results({ quiz, score, onReplay, onHome }) {
  return (
    <div className="card score">
      <div className="pct">{score.percentage}%</div>
      <p>
        {score.correctCount} / {score.questionCount} correct &middot;{" "}
        {score.totalEarned} / {score.totalPossible} pts
      </p>
      <p style={{ color: "var(--muted)" }}>{verdict(score.percentage)}</p>

      <div style={{ textAlign: "left", marginTop: 20 }}>
        {quiz.questions.map((q, i) => {
          const r = score.results[i];
          return (
            <div className="review-item" key={q.id}>
              <span className={`dot ${r.correct ? "good" : "bad"}`} />
              <div className="review-body">
                <span>{q.prompt}</span>
                {!r.correct && (
                  <span className="review-answer">
                    Correct answer: {correctAnswerText(q) || "—"}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="actions" style={{ justifyContent: "center" }}>
        <button className="btn primary" onClick={onReplay}>
          Replay
        </button>
        <button className="btn ghost" onClick={onHome}>
          Change options
        </button>
      </div>
    </div>
  );
}
