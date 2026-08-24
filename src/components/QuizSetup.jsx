import { useMemo, useState } from "react";
import { slotCount, buildQuestions } from "../lib/session.js";

const TYPE_LABELS = {
  "multiple-choice": "Multiple choice",
  "true-false": "True / false",
  "free-text": "Fill in the blank",
};

const DIFFICULTY_LABELS = { easy: "Easy", medium: "Medium", hard: "Hard" };
const DIFFICULTY_ORDER = ["easy", "medium", "hard"];

// Between picking a quiz and playing it: show metadata and let the player
// narrow the run by question type and/or difficulty.
export default function QuizSetup({ quiz, onStart, onBack }) {
  const [type, setType] = useState("all");
  const [difficulty, setDifficulty] = useState("all");

  const availableTypes = useMemo(
    () => [...new Set(quiz.questions.map((q) => q.type))],
    [quiz],
  );
  const availableDifficulties = useMemo(
    () => DIFFICULTY_ORDER.filter((d) => quiz.questions.some((q) => q.difficulty === d)),
    [quiz],
  );

  // One question per fact, so the count reflects the actual run length.
  const count = useMemo(
    () => slotCount(quiz.questions, { type, difficulty }),
    [quiz, type, difficulty],
  );

  const metaEntries = quiz.metadata ? Object.entries(quiz.metadata) : [];

  return (
    <div>
      <div className="progress-row">
        <button className="btn ghost" onClick={onBack}>
          &larr; Quizzes
        </button>
        <span>{quiz.title}</span>
      </div>

      <div className="card">
        <p className="prompt" style={{ marginBottom: metaEntries.length ? 16 : 0 }}>
          {quiz.title}
        </p>
        {metaEntries.length > 0 && (
          <dl className="meta-list">
            {metaEntries.map(([label, value]) => (
              <div className="meta-row" key={label}>
                <dt>{label}</dt>
                <dd>{String(value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <div className="card">
        {availableTypes.length > 1 && (
          <div className="setup-section">
            <span className="setup-label">Question type</span>
            <div className="chips">
              <Chip active={type === "all"} onClick={() => setType("all")}>
                All
              </Chip>
              {availableTypes.map((t) => (
                <Chip key={t} active={type === t} onClick={() => setType(t)}>
                  {TYPE_LABELS[t] || t}
                </Chip>
              ))}
            </div>
          </div>
        )}

        {availableDifficulties.length > 1 && (
          <div className="setup-section">
            <span className="setup-label">Difficulty</span>
            <div className="chips">
              <Chip active={difficulty === "all"} onClick={() => setDifficulty("all")}>
                All
              </Chip>
              {availableDifficulties.map((d) => (
                <Chip
                  key={d}
                  active={difficulty === d}
                  onClick={() => setDifficulty(d)}
                >
                  {DIFFICULTY_LABELS[d] || d}
                </Chip>
              ))}
            </div>
          </div>
        )}

        <div
          className="actions"
          style={{ justifyContent: "space-between", alignItems: "center" }}
        >
          <span className="meta">
            {count} {count === 1 ? "question" : "questions"}
          </span>
          <button
            className="btn primary"
            disabled={count === 0}
            onClick={() => onStart(buildQuestions(quiz.questions, { type, difficulty }))}
          >
            Start
          </button>
        </div>
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button className={`chip ${active ? "active" : ""}`} onClick={onClick}>
      {children}
    </button>
  );
}
