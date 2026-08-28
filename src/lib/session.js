// Builds the actual set of questions for a run.
//
// Questions that share a `factId` are the same fact asked in different formats
// (e.g. true/false vs multiple-choice vs fill-in-the-blank). They collapse into
// one "slot" so a fact appears at most once per run. Questions without a
// `factId` are standalone and each get their own slot.
//
// Filters are multi-select: each is an array of allowed values, and an empty
// array (or missing field) means "no restriction". A question matches when its
// type, difficulty, AND category each fall inside the allowed lists. A plain
// string is accepted as a one-value list.
function inFilter(list, value) {
  if (list == null) return true;
  const allowed = Array.isArray(list) ? list : [list];
  return allowed.length === 0 || allowed.includes(value);
}

function matchesFilters(q, { type, difficulty, category } = {}) {
  return (
    inFilter(type, q.type) &&
    inFilter(difficulty, q.difficulty) &&
    inFilter(category, q.category)
  );
}

// Returns an array of slots, each slot being an array of matching variants,
// in first-appearance order.
export function groupIntoSlots(questions, filters = {}) {
  const slots = [];
  const byFact = new Map();
  for (const q of questions) {
    if (!matchesFilters(q, filters)) continue;
    if (!q.factId) {
      slots.push([q]);
      continue;
    }
    if (!byFact.has(q.factId)) {
      const variants = [];
      byFact.set(q.factId, variants);
      slots.push(variants);
    }
    byFact.get(q.factId).push(q);
  }
  return slots;
}

// How many questions a run will contain for the given filters (one per slot).
export function slotCount(questions, filters) {
  return groupIntoSlots(questions, filters).length;
}

const DIFFICULTY_RANK = { easy: 0, medium: 1, hard: 2 };

// Fisher-Yates shuffle. Option ids stay attached to their option objects, so
// grading (which compares ids) is unaffected by display order.
export function shuffled(array) {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Picks one question per slot. mode "random" varies the format each play;
// "hardest" always takes the toughest available variant. Multiple-choice
// options are shuffled per run so the correct answer isn't always in the same
// position.
export function buildQuestions(questions, filters, mode = "random") {
  return groupIntoSlots(questions, filters).map((variants) => {
    let q;
    if (variants.length === 1) {
      q = variants[0];
    } else if (mode === "hardest") {
      q = variants.reduce((a, b) =>
        (DIFFICULTY_RANK[b.difficulty] ?? 0) > (DIFFICULTY_RANK[a.difficulty] ?? 0)
          ? b
          : a,
      );
    } else {
      q = variants[Math.floor(Math.random() * variants.length)];
    }
    return q.type === "multiple-choice"
      ? { ...q, options: shuffled(q.options) }
      : q;
  });
}
