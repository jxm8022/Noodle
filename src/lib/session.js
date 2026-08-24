// Builds the actual set of questions for a run.
//
// Questions that share a `factId` are the same fact asked in different formats
// (e.g. true/false vs multiple-choice vs fill-in-the-blank). They collapse into
// one "slot" so a fact appears at most once per run. Questions without a
// `factId` are standalone and each get their own slot.

function matchesFilters(q, { type, difficulty }) {
  return (
    (type === "all" || q.type === type) &&
    (difficulty === "all" || q.difficulty === difficulty)
  );
}

// Returns an array of slots, each slot being an array of matching variants,
// in first-appearance order.
export function groupIntoSlots(questions, filters = { type: "all", difficulty: "all" }) {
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

// Picks one question per slot. mode "random" varies the format each play;
// "hardest" always takes the toughest available variant.
export function buildQuestions(questions, filters, mode = "random") {
  return groupIntoSlots(questions, filters).map((variants) => {
    if (variants.length === 1) return variants[0];
    if (mode === "hardest") {
      return variants.reduce((a, b) =>
        (DIFFICULTY_RANK[b.difficulty] ?? 0) > (DIFFICULTY_RANK[a.difficulty] ?? 0)
          ? b
          : a,
      );
    }
    return variants[Math.floor(Math.random() * variants.length)];
  });
}
