// Helpers for the Editor page: id generation and turning form drafts into the
// JSON shapes the app reads.

export const SCHEMA_VERSION = "2.0.0";

export function slugify(str) {
  return (
    String(str)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "item"
  );
}

// Returns `base`, or `base-2`, `base-3`, ... so it doesn't collide with `taken`.
export function uniqueId(base, taken) {
  const set = new Set(taken);
  if (!set.has(base)) return base;
  let i = 2;
  while (set.has(`${base}-${i}`)) i += 1;
  return `${base}-${i}`;
}

// Next `<quizId>-NNN` id not already used.
export function nextQuestionId(quizId, usedIds) {
  const set = new Set(usedIds);
  let n = 1;
  const pad = (x) => String(x).padStart(3, "0");
  while (set.has(`${quizId}-${pad(n)}`)) n += 1;
  return `${quizId}-${pad(n)}`;
}

export function optionId(i) {
  return String.fromCharCode(97 + i); // a, b, c, ...
}

export function emptyDraft() {
  return {
    type: "multiple-choice",
    prompt: "",
    difficulty: "medium",
    points: 100,
    category: "",
    factId: "",
    explanation: "",
    hasMedia: false,
    mediaSrc: "",
    mediaAlt: "",
    options: [{ text: "" }, { text: "" }, { text: "" }, { text: "" }],
    correctIndex: 0,
    correctAnswer: true,
    acceptedAnswers: [""],
    caseSensitive: false,
  };
}

export function metadataObject(rows) {
  const out = {};
  for (const r of rows || []) {
    const label = (r.label || "").trim();
    if (!label) continue;
    out[label] = (r.value || "").trim();
  }
  return out;
}

// Returns an error message string, or null when the draft is valid.
export function validateDraft(d) {
  if (!d.prompt.trim()) return "prompt is required";
  if (d.type === "multiple-choice") {
    const filled = d.options.filter((o) => o.text.trim());
    if (filled.length < 2) return "add at least two options";
    const correct = d.options[d.correctIndex];
    if (!correct || !correct.text.trim()) return "mark a non-empty correct option";
  } else if (d.type === "free-text") {
    if (!d.acceptedAnswers.some((a) => a.trim())) return "add at least one accepted answer";
  } else if (d.type === "true-false") {
    if (typeof d.correctAnswer !== "boolean") return "choose True or False";
  }
  return null;
}

// Converts a validated draft into a question object with the given id.
export function buildQuestion(d, id) {
  const q = {
    id,
    type: d.type,
    prompt: d.prompt.trim(),
    difficulty: d.difficulty,
    points: Number(d.points) || 0,
    category: d.category.trim() || "general",
  };
  if (d.factId && d.factId.trim()) q.factId = d.factId.trim();

  if (d.type === "multiple-choice") {
    const filled = d.options
      .map((o, i) => ({ text: o.text.trim(), i }))
      .filter((o) => o.text);
    q.options = filled.map((o, idx) => ({ id: optionId(idx), text: o.text }));
    const pos = filled.findIndex((o) => o.i === d.correctIndex);
    q.correctOptionId = optionId(pos >= 0 ? pos : 0);
  } else if (d.type === "true-false") {
    q.correctAnswer = !!d.correctAnswer;
  } else if (d.type === "free-text") {
    q.acceptedAnswers = d.acceptedAnswers.map((a) => a.trim()).filter(Boolean);
    if (d.caseSensitive) q.caseSensitive = true;
  }

  if (d.explanation && d.explanation.trim()) q.explanation = d.explanation.trim();
  if (d.hasMedia && d.mediaSrc && d.mediaSrc.trim()) {
    q.media = {
      type: "image",
      src: d.mediaSrc.trim(),
      alt: (d.mediaAlt || "").trim(),
    };
  }
  return q;
}
