import { useMemo, useState } from "react";

// Pack list with an optional topic filter. Topics come from the packs
// themselves; the filter is multi-select toggle chips (no selection = all),
// matching the quiz setup filters.
export default function PackList({ manifest, onSelect }) {
  const [topics, setTopics] = useState([]);

  const availableTopics = useMemo(
    () =>
      [...new Set(manifest.packs.map((p) => p.topic).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [manifest],
  );

  const visiblePacks = useMemo(
    () =>
      topics.length === 0
        ? manifest.packs
        : manifest.packs.filter((p) => p.topic && topics.includes(p.topic)),
    [manifest, topics],
  );

  function toggleTopic(t) {
    setTopics((ts) => (ts.includes(t) ? ts.filter((x) => x !== t) : [...ts, t]));
  }

  return (
    <div>
      <div className="progress-row">
        <span>Pick a pack</span>
        <span>{visiblePacks.length} available</span>
      </div>

      {availableTopics.length > 1 && (
        <div className="setup-section">
          <span className="setup-label">
            Topic
            {topics.length > 0 ? ` (${topics.length} selected)` : " · all"}
          </span>
          <div className="chips">
            {availableTopics.map((t) => (
              <button
                key={t}
                type="button"
                className={`chip ${topics.includes(t) ? "active" : ""}`}
                onClick={() => toggleTopic(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {visiblePacks.length === 0 && (
        <p className="small">No packs match the selected topics.</p>
      )}

      {visiblePacks.map((pack) => {
        const count = pack.quizzes?.length ?? 0;
        return (
          <button
            key={pack.id}
            className="quiz-button"
            onClick={() => onSelect(pack)}
          >
            <span>
              <span className="title">
                {pack.emoji ? `${pack.emoji} ` : ""}
                {pack.title}
              </span>
              <span className="meta">
                {pack.description ? `${pack.description} \u00b7 ` : ""}
                {count} {count === 1 ? "quiz" : "quizzes"}
              </span>
            </span>
            <span className="badge">{pack.topic || "Pack"}</span>
          </button>
        );
      })}
    </div>
  );
}
