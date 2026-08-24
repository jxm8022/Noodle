import { useEffect, useState } from "react";
import { loadManifest, loadQuiz } from "../lib/loadTrivia.js";
import { writeFile, downloadJson } from "../lib/dataApi.js";
import {
  SCHEMA_VERSION,
  slugify,
  uniqueId,
  nextQuestionId,
  buildQuestion,
  validateDraft,
  emptyDraft,
  metadataObject,
} from "../lib/authoring.js";
import QuestionForm from "./QuestionForm.jsx";

// Local authoring tool. Each level (pack / quiz / questions) is optional, so
// you can add just a pack, a pack + quiz, or a pack + quiz + questions. IDs are
// generated automatically. Writes go to public/data via the dev API; if that
// isn't available, the generated files are offered as downloads.
export default function Editor() {
  const [manifest, setManifest] = useState(null);
  const [err, setErr] = useState(null);

  const [packMode, setPackMode] = useState("new"); // new | existing
  const [existingPackId, setExistingPackId] = useState("");
  const [newPack, setNewPack] = useState({ title: "", emoji: "", description: "" });

  const [quizMode, setQuizMode] = useState("new"); // existing | new (always required)
  const [existingQuizId, setExistingQuizId] = useState("");
  const [newQuiz, setNewQuiz] = useState({ title: "", metadata: [] });

  const [questions, setQuestions] = useState([]);

  const [status, setStatus] = useState(null); // { type, message }
  const [fallback, setFallback] = useState(null); // [{ path, data }]
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadManifest().then(setManifest).catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="status error">Couldn&apos;t load data: {err}</div>;
  if (!manifest) return <div className="status">Loading...</div>;

  const currentPack =
    packMode === "existing" ? manifest.packs.find((p) => p.id === existingPackId) : null;

  function selectPackMode(mode) {
    setPackMode(mode);
    // A new pack has no existing quizzes, so it must get a new quiz.
    if (mode === "new") setQuizMode("new");
  }

  function resetForm() {
    setPackMode("new");
    setExistingPackId("");
    setNewPack({ title: "", emoji: "", description: "" });
    setQuizMode("new");
    setExistingQuizId("");
    setNewQuiz({ title: "", metadata: [] });
    setQuestions([]);
  }

  async function save() {
    setStatus(null);
    setFallback(null);

    const willAddQuestions = questions.length > 0;

    if (packMode === "new" && !newPack.title.trim()) {
      return setStatus({ type: "error", message: "New pack needs a title." });
    }
    if (packMode === "existing" && !existingPackId) {
      return setStatus({ type: "error", message: "Choose an existing pack." });
    }
    // A quiz is always required.
    if (quizMode === "new" && !newQuiz.title.trim()) {
      return setStatus({ type: "error", message: "New quiz needs a title." });
    }
    if (quizMode === "existing" && !existingQuizId) {
      return setStatus({ type: "error", message: "Choose an existing quiz." });
    }
    // Adding to a quiz that already exists is only meaningful with questions.
    if (quizMode === "existing" && !willAddQuestions) {
      return setStatus({ type: "error", message: "Add at least one question to the existing quiz." });
    }
    for (let i = 0; i < questions.length; i += 1) {
      const msg = validateDraft(questions[i]);
      if (msg) return setStatus({ type: "error", message: `Question ${i + 1}: ${msg}` });
    }

    setSaving(true);
    try {
      const nextManifest = structuredClone(manifest);
      let manifestChanged = false;

      // Resolve pack
      let packId;
      let targetPack;
      if (packMode === "new") {
        packId = uniqueId(slugify(newPack.title), nextManifest.packs.map((p) => p.id));
        targetPack = { id: packId, title: newPack.title.trim(), quizzes: [] };
        if (newPack.emoji.trim()) targetPack.emoji = newPack.emoji.trim();
        if (newPack.description.trim()) targetPack.description = newPack.description.trim();
        nextManifest.packs.push(targetPack);
        manifestChanged = true;
      } else {
        packId = existingPackId;
        targetPack = nextManifest.packs.find((p) => p.id === packId);
      }

      // Resolve quiz
      let quizId = null;
      let quizFilePath = null;
      let baseQuestions = [];
      let quizData = null;

      if (quizMode === "existing") {
        const entry = targetPack.quizzes.find((q) => q.id === existingQuizId);
        quizId = entry.id;
        quizFilePath = entry.file;
        const loaded = await loadQuiz(quizFilePath);
        baseQuestions = loaded.questions || [];
        quizData = loaded;
      } else if (quizMode === "new") {
        quizId = uniqueId(slugify(newQuiz.title), targetPack.quizzes.map((q) => q.id));
        quizFilePath = `quizzes/${packId}/${quizId}.json`;
        quizData = {
          schemaVersion: SCHEMA_VERSION,
          id: quizId,
          packId,
          title: newQuiz.title.trim(),
          questions: [],
        };
        const meta = metadataObject(newQuiz.metadata);
        if (Object.keys(meta).length) quizData.metadata = meta;
        targetPack.quizzes.push({ id: quizId, title: newQuiz.title.trim(), file: quizFilePath });
        manifestChanged = true;
      }

      // Build questions
      if (willAddQuestions && quizId) {
        const built = [];
        for (const d of questions) {
          const id = nextQuestionId(quizId, [
            ...baseQuestions.map((q) => q.id),
            ...built.map((b) => b.id),
          ]);
          built.push(buildQuestion(d, id));
        }
        quizData = { ...quizData, questions: [...baseQuestions, ...built] };
      }

      const writes = [];
      if (quizData && quizFilePath) writes.push({ path: quizFilePath, data: quizData });
      if (manifestChanged) writes.push({ path: "index.json", data: nextManifest });

      try {
        for (const w of writes) await writeFile(w.path, w.data);
        setStatus({ type: "success", message: `Saved: ${writes.map((w) => w.path).join(", ")}` });
        const fresh = await loadManifest();
        setManifest(fresh);
        resetForm();
      } catch (e) {
        setFallback(writes);
        setStatus({
          type: "error",
          message: `Couldn't write automatically (${e.message}). Download the files below and place them under public/data/.`,
        });
      }
    } catch (e) {
      setStatus({ type: "error", message: e.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h2 className="section-title">Add content</h2>
      <p className="small">
        Pick or create a pack, then a quiz (always required, choose an existing
        one or create a new one). Questions are optional. IDs are generated for
        you.
      </p>

      <div className="card">
        <div className="field">
          <label>Pack</label>
          <div className="chips">
            <button
              type="button"
              className={`chip ${packMode === "existing" ? "active" : ""}`}
              disabled={manifest.packs.length === 0}
              onClick={() => selectPackMode("existing")}
            >
              Existing pack
            </button>
            <button
              type="button"
              className={`chip ${packMode === "new" ? "active" : ""}`}
              onClick={() => selectPackMode("new")}
            >
              New pack
            </button>
          </div>
        </div>

        {packMode === "existing" ? (
          <div className="field">
            <label>Choose pack</label>
            <select value={existingPackId} onChange={(e) => setExistingPackId(e.target.value)}>
              <option value="">Select...</option>
              {manifest.packs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <>
            <div className="field">
              <label>Title</label>
              <input
                type="text"
                value={newPack.title}
                onChange={(e) => setNewPack({ ...newPack, title: e.target.value })}
                placeholder="e.g. World Capitals"
              />
              {newPack.title.trim() && (
                <span className="small">id: {slugify(newPack.title)}</span>
              )}
            </div>
            <div className="inline">
              <div className="field">
                <label>Emoji (optional)</label>
                <input
                  type="text"
                  value={newPack.emoji}
                  onChange={(e) => setNewPack({ ...newPack, emoji: e.target.value })}
                  placeholder="🌍"
                />
              </div>
              <div className="field">
                <label>Description (optional)</label>
                <input
                  type="text"
                  value={newPack.description}
                  onChange={(e) => setNewPack({ ...newPack, description: e.target.value })}
                />
              </div>
            </div>
          </>
        )}
      </div>

      <div className="card">
        <div className="field">
          <label>Quiz</label>
          <div className="chips">
            {packMode === "existing" && (
              <button
                type="button"
                className={`chip ${quizMode === "existing" ? "active" : ""}`}
                disabled={!currentPack || currentPack.quizzes.length === 0}
                onClick={() => setQuizMode("existing")}
              >
                Existing quiz
              </button>
            )}
            <button
              type="button"
              className={`chip ${quizMode === "new" ? "active" : ""}`}
              onClick={() => setQuizMode("new")}
            >
              New quiz
            </button>
          </div>
        </div>

        {quizMode === "existing" && (
          <div className="field">
            <label>Choose quiz</label>
            <select value={existingQuizId} onChange={(e) => setExistingQuizId(e.target.value)}>
              <option value="">Select...</option>
              {currentPack?.quizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {quizMode === "new" && (
          <>
            <div className="field">
              <label>Title</label>
              <input
                type="text"
                value={newQuiz.title}
                onChange={(e) => setNewQuiz({ ...newQuiz, title: e.target.value })}
                placeholder="e.g. European Capitals"
              />
            </div>
            <MetadataEditor
              value={newQuiz.metadata}
              onChange={(metadata) => setNewQuiz({ ...newQuiz, metadata })}
            />
          </>
        )}
      </div>

      <div className="card">
        <div className="progress-row">
          <strong>Questions</strong>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => setQuestions((qs) => [...qs, emptyDraft()])}
          >
            + Add question
          </button>
        </div>
        {questions.length === 0 && (
          <p className="small">No questions yet. Add one of any type.</p>
        )}
        {questions.map((q, i) => (
          <QuestionForm
            key={i}
            index={i}
            value={q}
            onChange={(v) => setQuestions((qs) => qs.map((x, idx) => (idx === i ? v : x)))}
            onRemove={() => setQuestions((qs) => qs.filter((_, idx) => idx !== i))}
          />
        ))}
      </div>

      {status && <div className={`status ${status.type}`}>{status.message}</div>}

      {fallback && (
        <div className="card">
          <p className="small">
            Save these files under <code>public/data/</code>:
          </p>
          {fallback.map((w) => (
            <div key={w.path} className="field">
              <label>{w.path}</label>
              <pre className="export">{JSON.stringify(w.data, null, 2)}</pre>
              <button
                type="button"
                className="btn ghost small"
                onClick={() => downloadJson(w.path, w.data)}
              >
                Download {w.path.split("/").pop()}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="actions">
        <button className="btn primary" onClick={save} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </button>
        <button className="btn ghost" onClick={resetForm} disabled={saving}>
          Reset
        </button>
      </div>
    </div>
  );
}

function MetadataEditor({ value, onChange }) {
  const set = (i, patch) => onChange(value.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  return (
    <div className="field">
      <label>Metadata (optional)</label>
      {value.map((row, i) => (
        <div className="option-row" key={i}>
          <input
            type="text"
            placeholder="Label"
            value={row.label}
            onChange={(e) => set(i, { label: e.target.value })}
          />
          <input
            type="text"
            placeholder="Value"
            value={row.value}
            onChange={(e) => set(i, { value: e.target.value })}
          />
          <button
            type="button"
            className="btn ghost small"
            onClick={() => onChange(value.filter((_, idx) => idx !== i))}
          >
            &times;
          </button>
        </div>
      ))}
      <button
        type="button"
        className="btn ghost small"
        onClick={() => onChange([...value, { label: "", value: "" }])}
      >
        + Add metadata
      </button>
    </div>
  );
}
