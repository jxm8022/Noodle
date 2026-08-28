import { forwardRef, useState } from "react";
import { optionId, autoCapitalize } from "../lib/authoring.js";

const DIFFS = [
  ["easy", "Easy"],
  ["medium", "Medium"],
  ["hard", "Hard"],
];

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
    const correctIndices = mc.correctIndices
      .filter((ci) => ci !== i)
      .map((ci) => (ci > i ? ci - 1 : ci));
    const correctIndex = (correctIndices[0] ?? 0) >= options.length
      ? 0
      : correctIndices[0] ?? 0;
    setFmt("mc", {
      options,
      correctIndices: correctIndices.length ? correctIndices : [0],
      correctIndex,
    });
  };
  // Mode switch keeps both representations in sync: single-select reads
  // `correctIndex` (legacy shape), multi-select reads `correctIndices`.
  const setMultiSelect = (multi) => {
    if (multi === mc.multiSelect) return;
    setFmt("mc", multi
      ? { multiSelect: true, correctIndices: [mc.correctIndex] }
      : {
          multiSelect: false,
          correctIndex: mc.correctIndices[0] ?? 0,
          correctIndices: [mc.correctIndices[0] ?? 0],
        });
  };
  const setCorrect = (i) =>
    setFmt("mc", { correctIndex: i, correctIndices: [i] });
  const toggleCorrect = (i) => {
    const has = mc.correctIndices.includes(i);
    const next = has
      ? mc.correctIndices.filter((ci) => ci !== i)
      : [...mc.correctIndices, i];
    setFmt("mc", {
      correctIndices: next,
      correctIndex: next[0] ?? 0,
    });
  };

  // Live preview of the derived true/false statements (derive mode). A
  // template with two {answer} placeholders (only valid in multi-select mode)
  // previews one statement per ordered pair of distinct options.
  const filledMc = mc.options
    .map((o, i) => ({ text: o.text.trim(), i }))
    .filter((o) => o.text);
  const placeholderCount = (value.tf.template.match(/\{answer\}/g) || []).length;
  const previewCombos =
    placeholderCount >= 2 && mc.multiSelect
      ? filledMc
          .filter((a) => mc.correctIndices.includes(a.i))
          .flatMap((a) =>
            filledMc
              .filter((b) => b.i !== a.i)
              .map((b) => [a, b]),
          )
      : filledMc.map((o) => [o]);
  const fillTemplate = (template, texts) => {
    let i = 0;
    return template.replace(/\{answer\}/g, () => {
      const text = texts[i];
      if (i < texts.length - 1) i += 1;
      return text ?? "";
    });
  };
  const tfPreview =
    value.tf.derive && placeholderCount > 0
      ? previewCombos.map((combo) => ({
          statement: fillTemplate(value.tf.template, combo.map((o) => o.text)),
          correct: combo.every((o) => mc.correctIndices.includes(o.i)),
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
              <label>Selection mode</label>
              <div className="chips">
                <button
                  type="button"
                  className={`chip ${!mc.multiSelect ? "active" : ""}`}
                  onClick={() => setMultiSelect(false)}
                >
                  Select one
                </button>
                <button
                  type="button"
                  className={`chip ${mc.multiSelect ? "active" : ""}`}
                  onClick={() => setMultiSelect(true)}
                >
                  Select all that apply
                </button>
              </div>
            </div>
            <div className="field">
              <label>
                {mc.multiSelect
                  ? "Options (mark every correct one)"
                  : "Options (select the correct one)"}
              </label>
              {mc.options.map((o, i) => (
                <div className="option-row" key={i}>
                  {mc.multiSelect ? (
                    <input
                      type="checkbox"
                      checked={mc.correctIndices.includes(i)}
                      onChange={() => toggleCorrect(i)}
                    />
                  ) : (
                    <input
                      type="radio"
                      name={`correct-${index}`}
                      checked={mc.correctIndex === i}
                      onChange={() => setCorrect(i)}
                    />
                  )}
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
                    at random each run. With two {"{answer}"} placeholders
                    (select-all mode only), one statement is generated per
                    ordered pair of options, true when both are correct ones.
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
                  filled-in option is a correct one (any marked option, in
                  either selection mode), <strong>False</strong> otherwise.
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
