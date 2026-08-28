// Helpers for the Editor page: id generation and turning form drafts into the
// JSON shapes the app reads.
//
// One editor card = one "fact". A fact can be asked in up to three formats
// (true/false, multiple-choice, fill-in-the-blank). Enabling more than one
// format produces several questions that share a `factId`, so the same fact is
// asked at most once per run (see src/lib/session.js).

export const SCHEMA_VERSION = "2.0.0";

// Ordered list of the answer formats a fact can enable.
export const FORMATS = ["tf", "mc", "ft"];

// Maps the short draft key to the stored question `type`.
export const FORMAT_TYPE = {
  tf: "true-false",
  mc: "multiple-choice",
  ft: "free-text",
};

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

// Keeps category/topic text tidy for player-facing filter chips: every word
// starts with a capital letter ("space facts" -> "Space Facts").
export function autoCapitalize(text) {
  return text.replace(/\S+/g, (word) =>
    word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word,
  );
}

// A blank fact draft. Multiple choice is enabled by default since it's the most
// common format; the other two can be toggled on.
export function emptyDraft() {
  return {
    factId: "", // optional; auto-derived from the question text when blank
    question: "", // shared prompt used by multiple-choice and fill-in-the-blank
    category: "",
    explanation: "",
    hasMedia: false,
    mediaSrc: "",
    mediaAlt: "",
    tf: {
      enabled: false,
      existingId: null, // manual mode: the stored statement question's id
      existingVariants: [], // derive mode: [{ id, prompt }] of stored derived questions
      derive: false, // derive true/false statements from the MC options
      statement: "", // manual mode prompt
      template: "", // derive mode prompt; must contain {answer}
      difficulty: "easy",
      points: 50,
      correctAnswer: true, // manual mode only
    },
    mc: {
      enabled: true,
      existingId: null,
      difficulty: "medium",
      points: 100,
      options: [{ text: "" }, { text: "" }, { text: "" }, { text: "" }],
      correctIndex: 0,
    },
    ft: {
      enabled: false,
      existingId: null,
      difficulty: "hard",
      points: 150,
      acceptedAnswers: [""],
      caseSensitive: false,
    },
  };
}

// Groups stored questions into fact drafts. Questions sharing a `factId` merge
// into one draft with the matching formats enabled; a question without a
// `factId` becomes its own single-format draft. First-appearance order is kept.
export function questionsToFacts(questions) {
  const order = [];
  const byKey = new Map();
  let solo = 0;

  for (const q of questions || []) {
    const key = q.factId ? `fact:${q.factId}` : `solo:${solo++}`;
    let fact = byKey.get(key);
    if (!fact) {
      fact = emptyDraft();
      // Start with every format off; enable only the ones actually present.
      fact.tf.enabled = false;
      fact.mc.enabled = false;
      fact.ft.enabled = false;
      fact.factId = q.factId || "";
      fact.category = q.category || "";
      byKey.set(key, fact);
      order.push(key);
    }

    // Shared fields take the first non-empty value across the fact's variants.
    if (!fact.explanation && q.explanation) fact.explanation = q.explanation;
    if (!fact.hasMedia && q.media) {
      fact.hasMedia = true;
      fact.mediaSrc = q.media.src || "";
      fact.mediaAlt = q.media.alt || "";
    }

    if (q.type === "true-false") {
      if (q.template) {
        // A derived variant (generated from the MC options via a template).
        // Keep template/scoring from the first variant and collect every
        // variant so its id survives a save round-trip.
        if (!fact.tf.enabled || !fact.tf.derive) {
          fact.tf = {
            enabled: true,
            derive: true,
            existingId: null,
            existingVariants: [],
            statement: "",
            template: q.template,
            difficulty: q.difficulty || "easy",
            points: q.points ?? 50,
            correctAnswer: true,
          };
        }
        fact.tf.existingVariants.push({ id: q.id, prompt: q.prompt || "" });
      } else {
        fact.tf = {
          enabled: true,
          derive: false,
          existingId: q.id,
          existingVariants: [],
          statement: q.prompt || "",
          template: "",
          difficulty: q.difficulty || "easy",
          points: q.points ?? 50,
          correctAnswer: q.correctAnswer ?? true,
        };
      }
    } else if (q.type === "multiple-choice") {
      if (!fact.question) fact.question = q.prompt || "";
      const options = (q.options || []).map((o) => ({ text: o.text }));
      while (options.length < 4) options.push({ text: "" });
      const idx = (q.options || []).findIndex((o) => o.id === q.correctOptionId);
      fact.mc = {
        enabled: true,
        existingId: q.id,
        difficulty: q.difficulty || "medium",
        points: q.points ?? 100,
        options,
        correctIndex: idx >= 0 ? idx : 0,
      };
    } else if (q.type === "free-text") {
      if (!fact.question) fact.question = q.prompt || "";
      fact.ft = {
        enabled: true,
        existingId: q.id,
        difficulty: q.difficulty || "hard",
        points: q.points ?? 150,
        acceptedAnswers: q.acceptedAnswers?.length ? [...q.acceptedAnswers] : [""],
        caseSensitive: !!q.caseSensitive,
      };
    }
  }

  return order.map((k) => byKey.get(k));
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

// Returns an error message string, or null when the fact is valid.
export function validateFact(fact) {
  const enabled = FORMATS.filter((k) => fact[k].enabled);
  if (enabled.length === 0) return "enable at least one answer format";

  // Derivation requirements come first so a bad template isn't masked by
  // other format errors.
  if (fact.tf.enabled && fact.tf.derive) {
    if (!fact.mc.enabled) {
      return "deriving true/false requires multiple choice to be enabled";
    }
    if (!fact.tf.template.trim()) return "true/false template is required";
    if (!fact.tf.template.includes("{answer}")) {
      return 'true/false template must include {answer}';
    }
  }

  const needsQuestion = fact.mc.enabled || fact.ft.enabled;
  if (needsQuestion && !fact.question.trim()) return "question text is required";

  if (fact.mc.enabled) {
    const filled = fact.mc.options.filter((o) => o.text.trim());
    if (filled.length < 2) return "multiple choice needs at least two options";
    const correct = fact.mc.options[fact.mc.correctIndex];
    if (!correct || !correct.text.trim()) return "mark a non-empty correct option";
  }
  if (fact.tf.enabled && !fact.tf.derive) {
    if (!fact.tf.statement.trim()) return "true/false needs a statement";
    if (typeof fact.tf.correctAnswer !== "boolean") return "choose True or False";
  }
  if (fact.ft.enabled) {
    if (!fact.ft.acceptedAnswers.some((a) => a.trim())) {
      return "fill-in-the-blank needs at least one accepted answer";
    }
  }
  return null;
}

// Expands a validated fact into one question object per enabled format.
// `assignId(existingId)` returns `existingId` when set (preserving an edited
// question's id) or a fresh id otherwise. Questions share a `factId` only when
// the fact enables more than one format.
export function buildFactQuestions(fact, assignId) {
  const enabled = FORMATS.filter((k) => fact[k].enabled);
  const factId =
    (fact.factId || "").trim() ||
    slugify(fact.question || fact.tf.statement || "fact");
  const useFactId = enabled.length > 1;

  const category = fact.category.trim() || "general";
  const explanation = fact.explanation.trim();
  const media =
    fact.hasMedia && fact.mediaSrc.trim()
      ? { type: "image", src: fact.mediaSrc.trim(), alt: (fact.mediaAlt || "").trim() }
      : null;

  const decorate = (q) => {
    if (useFactId) q.factId = factId;
    if (explanation) q.explanation = explanation;
    if (media) q.media = { ...media };
    return q;
  };

  const out = [];

  if (fact.tf.enabled) {
    const t = fact.tf;
    if (t.derive && fact.mc.enabled) {
      // One true/false statement per multiple-choice option: the template's
      // {answer} placeholder is replaced by the option text, and the statement
      // is true only when the filled-in option is the correct one. Each stored
      // question keeps its template so the editor can reconstruct it, and the
      // true statement so the results screen can show the real answer when a
      // variant is false.
      const m = fact.mc;
      const filled = m.options
        .map((o, i) => ({ text: o.text.trim(), i }))
        .filter((o) => o.text);
      const correctFilled = filled.findIndex((o) => o.i === m.correctIndex);
      const trueStatement = t.template
        .split("{answer}")
        .join(filled[correctFilled]?.text ?? "");
      for (let v = 0; v < filled.length; v += 1) {
        const prompt = t.template.split("{answer}").join(filled[v].text);
        const existing = (t.existingVariants || []).find((ev) => ev.prompt === prompt);
        out.push(
          decorate({
            id: assignId(existing?.id || null),
            type: "true-false",
            prompt,
            difficulty: t.difficulty,
            points: Number(t.points) || 0,
            category,
            correctAnswer: v === correctFilled,
            template: t.template,
            correctStatement: trueStatement,
          }),
        );
      }
    } else {
      out.push(
        decorate({
          id: assignId(t.existingId),
          type: "true-false",
          prompt: t.statement.trim(),
          difficulty: t.difficulty,
          points: Number(t.points) || 0,
          category,
          correctAnswer: !!t.correctAnswer,
        }),
      );
    }
  }

  if (fact.mc.enabled) {
    const m = fact.mc;
    const filled = m.options
      .map((o, i) => ({ text: o.text.trim(), i }))
      .filter((o) => o.text);
    const options = filled.map((o, idx) => ({ id: optionId(idx), text: o.text }));
    const pos = filled.findIndex((o) => o.i === m.correctIndex);
    out.push(
      decorate({
        id: assignId(m.existingId),
        type: "multiple-choice",
        prompt: fact.question.trim(),
        difficulty: m.difficulty,
        points: Number(m.points) || 0,
        category,
        options,
        correctOptionId: optionId(pos >= 0 ? pos : 0),
      }),
    );
  }

  if (fact.ft.enabled) {
    const f = fact.ft;
    const q = decorate({
      id: assignId(f.existingId),
      type: "free-text",
      prompt: fact.question.trim(),
      difficulty: f.difficulty,
      points: Number(f.points) || 0,
      category,
      acceptedAnswers: f.acceptedAnswers.map((a) => a.trim()).filter(Boolean),
    });
    if (f.caseSensitive) q.caseSensitive = true;
    out.push(q);
  }

  return out;
}
