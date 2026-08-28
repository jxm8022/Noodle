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
    factId: "", // optional; groups RELATED questions on the play side
    cardId: "", // optional; groups questions into ONE Add-content card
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
      // Which option(s) are correct, as indices into `options`. Single-select
      // mode (multiSelect: false) uses exactly one; "select all that apply"
      // mode marks every correct option.
      multiSelect: false,
      correctIndices: [0],
      correctIndex: 0, // kept in sync as correctIndices[0]; legacy single mode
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

// Groups stored questions into fact drafts. Three properties, three jobs:
//   cardId  -> which questions form ONE editor card (the Add-content grouping)
//   factId  -> which questions are related for players (play-side slot
//              grouping: at most one variant served per run)
//   id      -> the stored question's unique id (React keys, grading)
//
// Loading rules:
//   - Questions with a `cardId` group by it (authoritative: the card was
//     saved as one unit). Two related questions share a factId but have
//     different cardIds, so they load as two cards and stay related.
//   - Legacy questions without a cardId fall back to the factId heuristic:
//     different formats merge into one card; same-format collisions split
//     into separate cards (keeping their factId so the relation survives).
//   - Questions with neither become standalone cards.
export function questionsToFacts(questions) {
  const order = [];
  const byKey = new Map();
  let solo = 0;
  let dup = 0;

  // Can `fact` take `q` into one of its format slots? A derived true/false
  // variant merges when the TF slot is free (first variant) or already in
  // derive mode (subsequent variants); a manual statement only into a free
  // TF slot.
  const accepts = (fact, q, derivedTf) =>
    (q.type === "multiple-choice" && !fact.mc.enabled) ||
    (q.type === "free-text" && !fact.ft.enabled) ||
    (derivedTf && (!fact.tf.enabled || fact.tf.derive)) ||
    (!derivedTf && q.type === "true-false" && !fact.tf.enabled);

  for (const q of questions || []) {
    const derivedTf = q.type === "true-false" && !!q.template;
    let key;
    let fact = null;

    if (q.cardId) {
      key = `card:${q.cardId}`;
      fact = byKey.get(key) || null;
      if (fact && !accepts(fact, q, derivedTf)) {
        // Defensive: a cardId collision with a full slot splits rather than
        // overwrites.
        key = `card:${q.cardId}#${++dup}`;
        fact = null;
      }
    } else if (q.factId) {
      const baseKey = `fact:${q.factId}`;
      const existing = byKey.get(baseKey);
      if (!existing || accepts(existing, q, derivedTf)) {
        key = baseKey;
        fact = existing || null;
      } else {
        // Same-format collision on a legacy factId: separate card, factId
        // kept so the questions stay related on the play side.
        key = `${baseKey}#${++dup}`;
        fact = null;
      }
    } else {
      key = `solo:${solo++}`;
    }

    if (!fact) {
      fact = emptyDraft();
      // Start with every format off; enable only the ones actually present.
      fact.tf.enabled = false;
      fact.mc.enabled = false;
      fact.ft.enabled = false;
      fact.cardId = q.cardId || "";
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
      if (q.multiSelect) {
        // "Select all that apply": correct ids arrive as an array.
        const idxs = (q.correctOptionIds || [])
          .map((id) => (q.options || []).findIndex((o) => o.id === id))
          .filter((i) => i >= 0);
        fact.mc = {
          enabled: true,
          existingId: q.id,
          difficulty: q.difficulty || "medium",
          points: q.points ?? 100,
          options,
          multiSelect: true,
          correctIndices: idxs,
          correctIndex: idxs[0] ?? 0,
        };
      } else {
        const idx = (q.options || []).findIndex((o) => o.id === q.correctOptionId);
        fact.mc = {
          enabled: true,
          existingId: q.id,
          difficulty: q.difficulty || "medium",
          points: q.points ?? 100,
          options,
          multiSelect: false,
          correctIndices: [idx >= 0 ? idx : 0],
          correctIndex: idx >= 0 ? idx : 0,
        };
      }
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
    if (fact.mc.multiSelect) {
      const marked = fact.mc.correctIndices.filter(
        (i) => fact.mc.options[i] && fact.mc.options[i].text.trim(),
      );
      if (marked.length === 0)
        return "mark at least one correct option";
    } else {
      const correct = fact.mc.options[fact.mc.correctIndex];
      if (!correct || !correct.text.trim()) return "mark a non-empty correct option";
    }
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

// Expands a fact card into one question object per enabled format.
// `assignId(existingId)` returns `existingId` when set (preserving an edited
// question's id) or a fresh id otherwise.
//
// Stamping rules:
//   cardId -> always stamped (the Editor assigns one per card before calling
//             this; falls back to a slug if unset, e.g. in tests)
//   factId -> stamped when the card sets one explicitly (related questions),
//             or automatically when the card enables more than one format
//             (one fact asked in several ways).
export function buildFactQuestions(fact, assignId) {
  const enabled = FORMATS.filter((k) => fact[k].enabled);
  const explicitFactId = (fact.factId || "").trim();
  const cardKey =
    (fact.cardId || "").trim() ||
    slugify(fact.question || fact.tf.statement || "card");
  const factId = explicitFactId || slugify(fact.question || fact.tf.statement || "fact");
  const stampFactId = explicitFactId.length > 0 || enabled.length > 1;

  const category = fact.category.trim() || "general";
  const explanation = fact.explanation.trim();
  const media =
    fact.hasMedia && fact.mediaSrc.trim()
      ? { type: "image", src: fact.mediaSrc.trim(), alt: (fact.mediaAlt || "").trim() }
      : null;

  const decorate = (q) => {
    q.cardId = cardKey;
    if (stampFactId) q.factId = factId;
    if (explanation) q.explanation = explanation;
    if (media) q.media = { ...media };
    return q;
  };

  const out = [];

  if (fact.tf.enabled) {
    const t = fact.tf;
    if (t.derive && fact.mc.enabled) {
      // One true/false statement per combination of multiple-choice options.
      // The template's {answer} placeholders are replaced by option text: a
      // single placeholder yields one statement per option; a template with
      // two placeholders (e.g. "{answer} and {answer} are K-pop groups") is
      // only supported in "select all that apply" mode and yields one
      // statement per ordered pair of *distinct* options, true when BOTH are
      // correct options. Each stored question keeps its template so the
      // editor can reconstruct it, and the true statement so the results
      // screen can show the real answer when a variant is false.
      const m = fact.mc;
      const filled = m.options
        .map((o, i) => ({ text: o.text.trim(), i }))
        .filter((o) => o.text);
      const correctSet = m.multiSelect
        ? m.correctIndices
        : [m.correctIndex];
      const placeholderCount = (t.template.match(/\{answer\}/g) || []).length;
      const fills =
        placeholderCount >= 2 && m.multiSelect
          ? // Ordered pairs of distinct options (a,b): "BTS and Stray Kids"
            // and "Stray Kids and BTS" are separate variants that grade
            // identically, so a run can present either order.
            filled
              .filter((a) => correctSet.includes(a.i))
              .flatMap((a) =>
                filled
                  .filter((b) => b.i !== a.i)
                  .map((b) => [a, b]),
              )
          : filled.map((o) => [o]);
      const isTrue = (combo) => combo.every((o) => correctSet.includes(o.i));
      // Fills the template's {answer} placeholders, left to right, from the
      // given combination of option texts. If there are more placeholders
      // than texts (e.g. a two-placeholder template in single-select mode),
      // the last text repeats.
      const fill = (template, texts) => {
        let i = 0;
        return template.replace(/\{answer\}/g, () => {
          const text = texts[i];
          if (i < texts.length - 1) i += 1;
          return text ?? "";
        });
      };
      // Statement shown on the results screen for a false variant: the first
      // true statement (the template filled with correct options).
      const firstTrue = fills.find((c) => isTrue(c));
      const trueStatement = fill(t.template, firstTrue?.map((o) => o.text) ?? []);
      for (const combo of fills) {
        const prompt = fill(t.template, combo.map((o) => o.text));
        // Reuse the stored variant's id when one exists for this exact
        // statement, so re-saving doesn't fork new questions.
        const existing = (t.existingVariants || []).find((ev) => ev.prompt === prompt);
        out.push(
          decorate({
            id: assignId(existing?.id || null),
            type: "true-false",
            prompt,
            difficulty: t.difficulty,
            points: Number(t.points) || 0,
            category,
            correctAnswer: isTrue(combo),
            template: t.template,
            correctStatement: trueStatement,
          }),
        );
      }
    } else if (t.derive) {
      // Derive mode without its multiple-choice partner (only possible when
      // the stored data was edited outside the app). Emit the stored variants
      // as plain true/false statements so no variant is silently dropped.
      const variants = (t.existingVariants || []).filter((v) => v.id);
      for (const v of variants) {
        out.push(
          decorate({
            id: assignId(v.id),
            type: "true-false",
            prompt: v.prompt || t.statement.trim(),
            difficulty: t.difficulty,
            points: Number(t.points) || 0,
            category,
            correctAnswer: !!t.correctAnswer,
          }),
        );
      }
      if (variants.length === 0) {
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
    if (m.multiSelect) {
      // "Select all that apply": correct ids as an array, remapped through the
      // filled (non-empty) options like the single-select path.
      const correctOptionIds = m.correctIndices
        .filter((ci) => filled.some((o) => o.i === ci))
        .map((ci) => {
          const pos = filled.findIndex((o) => o.i === ci);
          return optionId(pos >= 0 ? pos : 0);
        });
      out.push(
        decorate({
          id: assignId(m.existingId),
          type: "multiple-choice",
          multiSelect: true,
          prompt: fact.question.trim(),
          difficulty: m.difficulty,
          points: Number(m.points) || 0,
          category,
          options,
          correctOptionIds,
        }),
      );
    } else {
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
