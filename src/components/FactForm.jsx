import { forwardRef, useState } from "react";
import { optionId } from "../lib/authoring.js";

const DIFFS = [
  ["easy", "Easy"],
  ["medium", "Medium"],
  ["hard", "Hard"],
];

// Keeps categories tidy for the player-facing filter chips: every word starts
// with a capital letter ("space facts" -> "Space Facts").
function autoCapitalize(text) {
  return text.replace(/\S+/g, (word) =>
    word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word,
  );
}

// Editor for a single fact. One card holds the shared question text plus up to
// three answer formats (multiple choice / true-false / fill-in-the-blank), each
// toggled on or off. Enabled formats are saved as questions sharing a factId.
// Forwards its ref (the card div) so the Editor can scroll new cards into view.
const FactForm = forwardRef(function FactForm(
  { index, value, onChange, onRemove, knownCategories = [] },
  ref,
) {
  const [showCustomCategory, setShowCustomCategory] = useState(false);
  // Existing questions start collapsed to keep long lists scannable; a click
  // on the header expands the full editor. New questions always render open.
  const [expanded, setExpanded] = useState(
    !value.tf.existingId &&
      !value.mc.existingId &&
      !value.ft.existingId &&
      (value.tf.existingVariants || []).length === 0,
  );
  const set = (patch) => onChange({ ...value, ...patch });
  const setFmt = (key, patch) =>
    onChange({ ...value, [key]: { ...value[key], ...patch } });
  const toggle = (key) => {
    // Turning multiple choice off breaks true/false derivation, so fall back
    // to a single manually-written statement in the same update.
    if (key === "mc" && value.mc.enabled && value.tf.derive) {
      onChange({
        ...value,
        mc: { ...value.mc, enabled: false },
        tf: { ...value.tf, derive: false },
      });
      return;
    }
    setFmt(key, { enabled: !value[key].enabled });
  };

  const isExisting =
    !!value.tf.existingId ||
    !!value.mc.existingId ||
    !!value.ft.existingId ||
    (value.tf.existingVariants || []).length > 0;

  // One-line summary shown when the card is collapsed.
  const formatSummary = [
    value.mc.enabled ? "Multiple choice" : null,
    value.tf.enabled
      ? value.tf.derive
        ? `True/false (${(value.tf.existingVariants || []).filter(Boolean).length || "multiple"} variations)`
        : "True/false"
      : null,
    value.ft.enabled ? "Fill in the blank" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const headline =
    value.question.trim() ||
    value.tf.statement.trim() ||
    "(untitled question)";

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

  // Live preview of the derived true/false statements (derive mode).
  const filledMc = mc.options
    .map((o, i) => ({ text: o.text.trim(), i }))
    .filter((o) => o.text);
  const tfPreview =
    value.tf.derive && value.tf.template.includes("{answer}")
      ? filledMc.map((o) => ({
          statement: value.tf.template.split("{answer}").join(o.text),
          correct: o.i === mc.correctIndex,
        }))
      : null;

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
    <div className="card" ref={ref}>
      <button
        type="button"
        className={`card-toggle ${expanded ? "" : "collapsed"}`}
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
      >
        <span className="card-toggle-title">
          <span className="chevron">{expanded ? "▾" : "▸"}</span>
          <strong>
            Question {index + 1}
            <span className="badge" style={{ marginLeft: 8 }}>
              {isExisting ? "Existing" : "New"}
            </span>
          </strong>
          <span className="small" style={{ marginLeft: 12, flex: 1, textAlign: "left" }}>
            {headline}
            {formatSummary && (
              <span className="muted-sep"> — {formatSummary}</span>
            )}
            {value.category && ` · ${value.category}`}
          </span>
        </span>
        <span
          className="btn ghost small"
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.stopPropagation();
              e.preventDefault();
              onRemove();
            }
          }}
        >
          {isExisting ? "Delete" : "Remove"}
        </span>
      </button>

      {expanded && (
        <>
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
          {knownCategories.length > 0 ? (
            <>
              <select
                value={knownCategories.includes(value.category) ? value.category : ""}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "__custom__") {
                    setShowCustomCategory(true);
                    set({ category: "" });
                  } else {
                    setShowCustomCategory(false);
                    set({ category: v });
                  }
                }}
              >
                <option value="" disabled>
                  {value.category ? value.category : "Select or type new..."}
                </option>
                {knownCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                {!knownCategories.includes(value.category) && value.category && (
                  <option value={value.category}>{value.category}</option>
                )}
                <option value="__custom__">Type a new category...</option>
              </select>
              {/* Free-text input appears when the admin picks "Type a new category..." */}
              {showCustomCategory && (
                <input
                  type="text"
                  autoFocus
                  value={value.category}
                  onChange={(e) => set({ category: autoCapitalize(e.target.value) })}
                  placeholder="e.g. Space Facts"
                  style={{ marginTop: 8 }}
                />
              )}
            </>
          ) : (
            <input
              type="text"
              value={value.category}
              onChange={(e) => set({ category: autoCapitalize(e.target.value) })}
              placeholder="general"
            />
          )}
          {knownCategories.length > 0 && !showCustomCategory && (
            <span className="small">
              Pick an existing category or choose &ldquo;Type a new
              category&rdquo; to add one.
            </span>
          )}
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
            {mc.enabled && (
              <div className="field">
                <label>True/false style</label>
                <div className="chips">
                  <button
                    type="button"
                    className={`chip ${!value.tf.derive ? "active" : ""}`}
                    onClick={() => setFmt("tf", { derive: false })}
                  >
                    Single statement
                  </button>
                  <button
                    type="button"
                    className={`chip ${value.tf.derive ? "active" : ""}`}
                    onClick={() => setFmt("tf", { derive: true })}
                  >
                    Derive from options
                  </button>
                </div>
              </div>
            )}

            {value.tf.derive && mc.enabled ? (
              <>
                <div className="field">
                  <label>Statement template</label>
                  <textarea
                    value={value.tf.template}
                    onChange={(e) => setFmt("tf", { template: e.target.value })}
                    placeholder="e.g. An orange is {answer}."
                  />
                  <span className="small">
                    Use {"{answer}"} where an option goes. One true/false
                    statement is generated per option, and a variation is picked
                    at random each run.
                  </span>
                </div>
                {tfPreview && tfPreview.length > 0 && (
                  <div className="field">
                    <label>Preview</label>
                    {tfPreview.map((p, i) => (
                      <div className="option-row" key={i}>
                        <span className="small" style={{ flex: 1 }}>
                          &ldquo;{p.statement}&rdquo;
                        </span>
                        <span className="badge">{p.correct ? "True" : "False"}</span>
                      </div>
                    ))}
                  </div>
                )}
                <p className="small">
                  Correct answer is automatic: <strong>True</strong> when the
                  filled-in option is the correct one, <strong>False</strong>{" "}
                  otherwise.
                </p>
              </>
            ) : (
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
              </>
            )}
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
        </>
      )}
    </div>
  );
});

export default FactForm;
