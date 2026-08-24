import { optionId } from "../lib/authoring.js";

const TYPES = [
  ["multiple-choice", "Multiple choice"],
  ["true-false", "True / false"],
  ["free-text", "Fill in the blank"],
];
const DIFFS = [
  ["easy", "Easy"],
  ["medium", "Medium"],
  ["hard", "Hard"],
];

// Controlled editor for a single draft question. Renders type-specific fields.
export default function QuestionForm({ index, value, onChange, onRemove }) {
  const set = (patch) => onChange({ ...value, ...patch });

  const setOption = (i, text) =>
    set({ options: value.options.map((o, idx) => (idx === i ? { text } : o)) });
  const addOption = () => set({ options: [...value.options, { text: "" }] });
  const removeOption = (i) => {
    const options = value.options.filter((_, idx) => idx !== i);
    const correctIndex = value.correctIndex >= options.length ? 0 : value.correctIndex;
    set({ options, correctIndex });
  };

  const setAnswer = (i, text) =>
    set({ acceptedAnswers: value.acceptedAnswers.map((a, idx) => (idx === i ? text : a)) });
  const addAnswer = () => set({ acceptedAnswers: [...value.acceptedAnswers, ""] });
  const removeAnswer = (i) =>
    set({ acceptedAnswers: value.acceptedAnswers.filter((_, idx) => idx !== i) });

  return (
    <div className="card">
      <div className="progress-row">
        <strong>Question {index + 1}</strong>
        <button type="button" className="btn ghost small" onClick={onRemove}>
          Remove
        </button>
      </div>

      <div className="field">
        <label>Type</label>
        <div className="chips">
          {TYPES.map(([v, l]) => (
            <button
              key={v}
              type="button"
              className={`chip ${value.type === v ? "active" : ""}`}
              onClick={() => set({ type: v })}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Prompt</label>
        <textarea
          value={value.prompt}
          onChange={(e) => set({ prompt: e.target.value })}
          placeholder="The question text"
        />
      </div>

      <div className="field">
        <label>Difficulty</label>
        <div className="chips">
          {DIFFS.map(([v, l]) => (
            <button
              key={v}
              type="button"
              className={`chip ${value.difficulty === v ? "active" : ""}`}
              onClick={() => set({ difficulty: v })}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="inline">
        <div className="field">
          <label>Points</label>
          <input
            type="number"
            min="0"
            value={value.points}
            onChange={(e) => set({ points: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Category</label>
          <input
            type="text"
            value={value.category}
            onChange={(e) => set({ category: e.target.value })}
            placeholder="general"
          />
        </div>
      </div>

      <div className="field">
        <label>Fact id (optional)</label>
        <input
          type="text"
          value={value.factId}
          onChange={(e) => set({ factId: e.target.value })}
          placeholder="Same id groups formats of one fact"
        />
      </div>

      {value.type === "multiple-choice" && (
        <div className="field">
          <label>Options (select the correct one)</label>
          {value.options.map((o, i) => (
            <div className="option-row" key={i}>
              <input
                type="radio"
                name={`correct-${index}`}
                checked={value.correctIndex === i}
                onChange={() => set({ correctIndex: i })}
              />
              <input
                type="text"
                value={o.text}
                onChange={(e) => setOption(i, e.target.value)}
                placeholder={`Option ${optionId(i).toUpperCase()}`}
              />
              {value.options.length > 2 && (
                <button
                  type="button"
                  className="btn ghost small"
                  onClick={() => removeOption(i)}
                >
                  &times;
                </button>
              )}
            </div>
          ))}
          <button type="button" className="btn ghost small" onClick={addOption}>
            + Add option
          </button>
        </div>
      )}

      {value.type === "true-false" && (
        <div className="field">
          <label>Correct answer</label>
          <div className="chips">
            <button
              type="button"
              className={`chip ${value.correctAnswer === true ? "active" : ""}`}
              onClick={() => set({ correctAnswer: true })}
            >
              True
            </button>
            <button
              type="button"
              className={`chip ${value.correctAnswer === false ? "active" : ""}`}
              onClick={() => set({ correctAnswer: false })}
            >
              False
            </button>
          </div>
        </div>
      )}

      {value.type === "free-text" && (
        <div className="field">
          <label>Accepted answers (list variants)</label>
          {value.acceptedAnswers.map((a, i) => (
            <div className="option-row" key={i}>
              <input
                type="text"
                value={a}
                onChange={(e) => setAnswer(i, e.target.value)}
                placeholder="Accepted answer"
              />
              {value.acceptedAnswers.length > 1 && (
                <button
                  type="button"
                  className="btn ghost small"
                  onClick={() => removeAnswer(i)}
                >
                  &times;
                </button>
              )}
            </div>
          ))}
          <button type="button" className="btn ghost small" onClick={addAnswer}>
            + Add answer
          </button>
          <label className="check">
            <input
              type="checkbox"
              checked={value.caseSensitive}
              onChange={(e) => set({ caseSensitive: e.target.checked })}
            />
            Case sensitive
          </label>
        </div>
      )}

      <div className="field">
        <label className="check">
          <input
            type="checkbox"
            checked={value.hasMedia}
            onChange={(e) => set({ hasMedia: e.target.checked })}
          />
          Attach an image
        </label>
        {value.hasMedia && (
          <div className="inline" style={{ marginTop: 8 }}>
            <input
              type="text"
              value={value.mediaSrc}
              onChange={(e) => set({ mediaSrc: e.target.value })}
              placeholder="media/<pack>/<file>.jpg"
            />
            <input
              type="text"
              value={value.mediaAlt}
              onChange={(e) => set({ mediaAlt: e.target.value })}
              placeholder="Alt text"
            />
          </div>
        )}
      </div>

      <div className="field">
        <label>Explanation (optional)</label>
        <textarea
          value={value.explanation}
          onChange={(e) => set({ explanation: e.target.value })}
          placeholder="Shown after answering"
        />
      </div>
    </div>
  );
}
