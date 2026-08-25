import { optionId } from "../lib/authoring.js";

const DIFFS = [
  ["easy", "Easy"],
  ["medium", "Medium"],
  ["hard", "Hard"],
];

// Editor for a single fact. One card holds the shared question text plus up to
// three answer formats (multiple choice / true-false / fill-in-the-blank), each
// toggled on or off. Enabled formats are saved as questions sharing a factId.
export default function FactForm({ index, value, onChange, onRemove }) {
  const set = (patch) => onChange({ ...value, ...patch });
  const setFmt = (key, patch) =>
    onChange({ ...value, [key]: { ...value[key], ...patch } });
  const toggle = (key) => setFmt(key, { enabled: !value[key].enabled });

  const isExisting =
    !!value.tf.existingId || !!value.mc.existingId || !!value.ft.existingId;

  // Multiple-choice option helpers.
  const mc = value.mc;
  const setOption = (i, text) =>
    setFmt("mc", { options: mc.options.map((o, idx) => (idx === i ? { text } : o)) });
  const addOption = () => setFmt("mc", { options: [...mc.options, { text: "" }] });
  const removeOption = (i) => {
    const options = mc.options.filter((_, idx) => idx !== i);
    const correctIndex = mc.correctIndex >= options.length ? 0 : mc.correctIndex;
    setFmt("mc", { options, correctIndex });
  };

  // Fill-in-the-blank answer helpers.
  const ft = value.ft;
  const setAnswer = (i, text) =>
    setFmt("ft", {
      acceptedAnswers: ft.acceptedAnswers.map((a, idx) => (idx === i ? text : a)),
    });
  const addAnswer = () => setFmt("ft", { acceptedAnswers: [...ft.acceptedAnswers, ""] });
  const removeAnswer = (i) =>
    setFmt("ft", { acceptedAnswers: ft.acceptedAnswers.filter((_, idx) => idx !== i) });

  const difficultyChips = (key) => (
    <div className="chips">
      {DIFFS.map(([v, l]) => (
        <button
          key={v}
          type="button"
          className={`chip ${value[key].difficulty === v ? "active" : ""}`}
          onClick={() => setFmt(key, { difficulty: v })}
        >
          {l}
        </button>
      ))}
    </div>
  );

  const scoring = (key) => (
    <div className="inline">
      <div className="field">
        <label>Difficulty</label>
        {difficultyChips(key)}
      </div>
      <div className="field">
        <label>Points</label>
        <input
          type="number"
          min="0"
          value={value[key].points}
          onChange={(e) => setFmt(key, { points: e.target.value })}
        />
      </div>
    </div>
  );

  return (
    <div className="card">
      <div className="progress-row">
        <strong>
          Question {index + 1}
          <span className="badge" style={{ marginLeft: 8 }}>
            {isExisting ? "Existing" : "New"}
          </span>
        </strong>
        <button type="button" className="btn ghost small" onClick={onRemove}>
          {isExisting ? "Delete" : "Remove"}
        </button>
      </div>

      <div className="field">
        <label>Question</label>
        <textarea
          value={value.question}
          onChange={(e) => set({ question: e.target.value })}
          placeholder="e.g. Who directed Star Trek: The Motion Picture?"
        />
        <span className="small">Used by multiple choice and fill-in-the-blank.</span>
      </div>

      <div className="inline">
        <div className="field">
          <label>Category</label>
          <input
            type="text"
            value={value.category}
            onChange={(e) => set({ category: e.target.value })}
            placeholder="general"
          />
        </div>
        <div className="field">
          <label>Fact id (optional)</label>
          <input
            type="text"
            value={value.factId}
            onChange={(e) => set({ factId: e.target.value })}
            placeholder="auto from question"
          />
        </div>
      </div>

      <p className="small">Answer formats (enable one or more):</p>

      {/* Multiple choice */}
      <div className="format-section">
        <label className="check">
          <input type="checkbox" checked={mc.enabled} onChange={() => toggle("mc")} />
          Multiple choice
        </label>
        {mc.enabled && (
          <>
            <div className="field">
              <label>Options (select the correct one)</label>
              {mc.options.map((o, i) => (
                <div className="option-row" key={i}>
                  <input
                    type="radio"
                    name={`correct-${index}`}
                    checked={mc.correctIndex === i}
                    onChange={() => setFmt("mc", { correctIndex: i })}
                  />
                  <input
                    type="text"
                    value={o.text}
                    onChange={(e) => setOption(i, e.target.value)}
                    placeholder={`Option ${optionId(i).toUpperCase()}`}
                  />
                  {mc.options.length > 2 && (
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
            {scoring("mc")}
          </>
        )}
      </div>

      {/* True / false */}
      <div className="format-section">
        <label className="check">
          <input type="checkbox" checked={value.tf.enabled} onChange={() => toggle("tf")} />
          True / false
        </label>
        {value.tf.enabled && (
          <>
            <div className="field">
              <label>Statement</label>
              <textarea
                value={value.tf.statement}
                onChange={(e) => setFmt("tf", { statement: e.target.value })}
                placeholder="e.g. Robert Wise directed Star Trek: The Motion Picture."
              />
            </div>
            <div className="field">
              <label>Correct answer</label>
              <div className="chips">
                <button
                  type="button"
                  className={`chip ${value.tf.correctAnswer === true ? "active" : ""}`}
                  onClick={() => setFmt("tf", { correctAnswer: true })}
                >
                  True
                </button>
                <button
                  type="button"
                  className={`chip ${value.tf.correctAnswer === false ? "active" : ""}`}
                  onClick={() => setFmt("tf", { correctAnswer: false })}
                >
                  False
                </button>
              </div>
            </div>
            {scoring("tf")}
          </>
        )}
      </div>

      {/* Fill in the blank */}
      <div className="format-section">
        <label className="check">
          <input type="checkbox" checked={ft.enabled} onChange={() => toggle("ft")} />
          Fill in the blank
        </label>
        {ft.enabled && (
          <>
            <div className="field">
              <label>Accepted answers (list variants)</label>
              {ft.acceptedAnswers.map((a, i) => (
                <div className="option-row" key={i}>
                  <input
                    type="text"
                    value={a}
                    onChange={(e) => setAnswer(i, e.target.value)}
                    placeholder="Accepted answer"
                  />
                  {ft.acceptedAnswers.length > 1 && (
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
                  checked={ft.caseSensitive}
                  onChange={(e) => setFmt("ft", { caseSensitive: e.target.checked })}
                />
                Case sensitive
              </label>
            </div>
            {scoring("ft")}
          </>
        )}
      </div>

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
