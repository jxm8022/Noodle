import { useState } from "react";
import { mediaUrl } from "../lib/loadTrivia.js";
import { isCorrect } from "../lib/scoring.js";

// Renders one question of any type. Once the player commits an answer it locks,
// shows feedback, and reports the answer + correctness up to the parent.
// Multi-select MC ("select all that apply") answers are arrays of option ids.
export default function QuestionCard({ question, onAnswered }) {
  const multi = question.type === "multiple-choice" && question.multiSelect;
  const [selected, setSelected] = useState(multi ? [] : null); // option id(s) | boolean
  const [typed, setTyped] = useState("");
  const [locked, setLocked] = useState(false);

  const answer = question.type === "free-text" ? typed : selected;
  const canSubmit =
    question.type === "free-text"
      ? typed.trim().length > 0
      : multi
        ? selected.length > 0
        : selected !== null;

  function submit() {
    if (!canSubmit || locked) return;
    setLocked(true);
    onAnswered(answer, isCorrect(question, answer));
  }

  const correct = locked && isCorrect(question, answer);

  return (
    <div className="card">
      <p className="prompt">{question.prompt}</p>

      {question.media?.type === "image" && (
        <img
          className="q-media"
          src={mediaUrl(question.media.src)}
          alt={question.media.alt || ""}
        />
      )}

      {question.type === "multiple-choice" && (
        <div className="options">
          {multi && !locked && (
            <p className="small" style={{ marginTop: 0 }}>
              Select all that apply, then submit.
            </p>
          )}
          {question.options.map((opt) => {
            const picked = multi ? selected.includes(opt.id) : opt.id === selected;
            const isCorrectOption = multi
              ? (question.correctOptionIds || []).includes(opt.id)
              : opt.id === question.correctOptionId;
            let cls = "option";
            if (locked) {
              // Feedback always reveals the right answer(s); a picked wrong
              // option is marked incorrect on top of that.
              if (isCorrectOption) cls += " correct";
              else if (picked) cls += " incorrect";
            } else if (picked) {
              cls += " selected";
            }
            return (
              <button
                key={opt.id}
                className={cls}
                disabled={locked}
                onClick={() =>
                  multi
                    ? setSelected((ids) =>
                        ids.includes(opt.id)
                          ? ids.filter((x) => x !== opt.id)
                          : [...ids, opt.id],
                      )
                    : setSelected(opt.id)
                }
              >
                {opt.text}
              </button>
            );
          })}
        </div>
      )}

      {question.type === "true-false" && (
        <div className="options">
          {[
            { label: "True", value: true },
            { label: "False", value: false },
          ].map((opt) => {
            let cls = "option";
            if (locked) {
              if (opt.value === question.correctAnswer) cls += " correct";
              else if (opt.value === selected) cls += " incorrect";
            } else if (opt.value === selected) {
              cls += " selected";
            }
            return (
              <button
                key={opt.label}
                className={cls}
                disabled={locked}
                onClick={() => setSelected(opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {question.type === "free-text" && (
        <input
          className="text-input"
          type="text"
          placeholder="Type your answer..."
          value={typed}
          disabled={locked}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
      )}

      {locked && (
        <div className={`feedback ${correct ? "good" : "bad"}`}>
          <strong>{correct ? "Correct" : "Incorrect"}</strong>
          {question.type === "free-text" && !correct && (
            <div className="explain">
              Accepted: {question.acceptedAnswers.join(", ")}
            </div>
          )}
          {question.explanation && (
            <div className="explain">{question.explanation}</div>
          )}
        </div>
      )}

      {!locked && (
        <div className="actions">
          <button className="btn primary" disabled={!canSubmit} onClick={submit}>
            Submit
          </button>
        </div>
      )}
    </div>
  );
}
