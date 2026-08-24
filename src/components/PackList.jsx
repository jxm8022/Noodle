export default function PackList({ manifest, onSelect }) {
  return (
    <div>
      <div className="progress-row">
        <span>Pick a pack</span>
        <span>{manifest.packs.length} available</span>
      </div>
      {manifest.packs.map((pack) => {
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
            <span className="badge">Pack</span>
          </button>
        );
      })}
    </div>
  );
}
