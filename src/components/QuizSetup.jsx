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
// narrow the run by question type, difficulty, and/or category. Every filter
// is multi-select: pick any combination (e.g. easy+hard), and an empty
// selection means "all".
export default function QuizSetup({ quiz, onStart, onBack }) {
  const [types, setTypes] = useState([]);
  const [difficulties, setDifficulties] = useState([]);
  const [categories, setCategories] = useState([]);

  const availableTypes = useMemo(
    () => [...new Set(quiz.questions.map((q) => q.type))],
    [quiz],
  );
  const availableDifficulties = useMemo(
    () => DIFFICULTY_ORDER.filter((d) => quiz.questions.some((q) => q.difficulty === d)),
    [quiz],
  );
  const availableCategories = useMemo(
    () => [...new Set(quiz.questions.map((q) => q.category).filter(Boolean))].sort(),
    [quiz],
  );

  // One question per fact, so the count reflects the actual run length.
  const filters = useMemo(
    () => ({ type: types, difficulty: difficulties, category: categories }),
    [types, difficulties, categories],
  );
  const count = useMemo(
    () => slotCount(quiz.questions, filters),
    [quiz, filters],
  );

  function toggle(list, setList, value) {
    setList(
      list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
    );
  }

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
          {quiz.emoji ? `${quiz.emoji} ` : ""}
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
            <span className="setup-label">
              Question type{types.length > 0 ? ` (${types.length} selected)` : " · all"}
            </span>
            <div className="chips">
              {availableTypes.map((t) => (
                <Chip
                  key={t}
                  active={types.includes(t)}
                  onClick={() => toggle(types, setTypes, t)}
                >
                  {TYPE_LABELS[t] || t}
                </Chip>
              ))}
            </div>
          </div>
        )}

        {availableDifficulties.length > 1 && (
          <div className="setup-section">
            <span className="setup-label">
              Difficulty
              {difficulties.length > 0 ? ` (${difficulties.length} selected)` : " · all"}
            </span>
            <div className="chips">
              {availableDifficulties.map((d) => (
                <Chip
                  key={d}
                  active={difficulties.includes(d)}
                  onClick={() => toggle(difficulties, setDifficulties, d)}
                >
                  {DIFFICULTY_LABELS[d] || d}
                </Chip>
              ))}
            </div>
          </div>
        )}

        {availableCategories.length > 1 && (
          <div className="setup-section">
            <span className="setup-label">
              Category
              {categories.length > 0 ? ` (${categories.length} selected)` : " · all"}
            </span>
            <div className="chips">
              {availableCategories.map((c) => (
                <Chip
                  key={c}
                  active={categories.includes(c)}
                  onClick={() => toggle(categories, setCategories, c)}
                >
                  {c}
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
            onClick={() => onStart(buildQuestions(quiz.questions, filters))}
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
