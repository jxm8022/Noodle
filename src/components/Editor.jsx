import { useEffect, useMemo, useRef, useState } from "react";
import { subscribeManifest, loadQuiz } from "../lib/loadTrivia.js";
import { savePack, saveQuiz, deletePack, deleteQuiz } from "../lib/dataApi.js";
import { watchAuth, signInWithGoogle, signOutUser } from "../lib/auth.js";
import { isCurrentUserAdmin } from "../lib/admin.js";
import AdminsPanel from "./AdminsPanel.jsx";
import {
  SCHEMA_VERSION,
  slugify,
  uniqueId,
  nextQuestionId,
  buildFactQuestions,
  validateFact,
  emptyDraft,
  questionsToFacts,
  metadataObject,
  autoCapitalize,
} from "../lib/authoring.js";
import FactForm from "./FactForm.jsx";
import HelpModal from "./HelpModal.jsx";

// Admin authoring tool. Reading content is public, but writing requires being
// signed in as the admin (enforced by Firestore rules on the account's UID).
// Pick or create a pack, then a quiz (always required). When editing an
// existing quiz, its questions load as editable drafts; each question can
// offer several answer formats at once. IDs are generated for new questions
// and preserved for existing ones. Writes go straight to Firestore.
export default function Editor() {
  const [manifest, setManifest] = useState(null);
  const [err, setErr] = useState(null);

  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);

  const [packMode, setPackMode] = useState("new"); // new | existing
  const [existingPackId, setExistingPackId] = useState("");
  const [newPack, setNewPack] = useState({ title: "", emoji: "", description: "", topic: "" });

  // Editable copy of the selected existing pack's fields (title, emoji,
  // description, topic). Kept in sync when the selection changes; saving
  // writes all four fields (an emptied one is removed).
  const [packEdits, setPackEdits] = useState(null);

  const [quizMode, setQuizMode] = useState("new"); // existing | new (always required)
  const [existingQuizId, setExistingQuizId] = useState("");
  const [existingQuiz, setExistingQuiz] = useState(null); // loaded quiz data
  const [newQuiz, setNewQuiz] = useState({ title: "", emoji: "", description: "", metadata: [] });

  const [facts, setFacts] = useState([]);

  // Categories already used across loaded quizzes, offered as dropdown
  // suggestions on the Category field.
  const knownCategories = useMemo(() => {
    const set = new Set();
    if (existingQuiz?.questions) {
      for (const q of existingQuiz.questions) {
        if (q.category) set.add(q.category);
      }
    }
    for (const f of facts) {
      if (f.category) set.add(f.category);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [existingQuiz, facts]);

  const [status, setStatus] = useState(null); // { type, message }
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [scrollToIndex, setScrollToIndex] = useState(null); // card to scroll to after add

  // Scroll the newest question card into view when one is added.
  // NOTE: all hooks must stay ABOVE the early returns below (auth gate,
  // admin gate, error/loading states). A hook after a conditional return
  // breaks the Rules of Hooks and crashes the component with
  // "Rendered more hooks than during the previous render".
  const newCardRef = useRef(null);
  useEffect(() => {
    if (scrollToIndex != null) {
      // Defer one frame so the new card is mounted and laid out.
      const id = requestAnimationFrame(() => {
        newCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        setScrollToIndex(null);
      });
      return () => cancelAnimationFrame(id);
    }
  }, [scrollToIndex, facts.length]);

  // Live manifest, same as the Play page: instant from cache, updates itself
  // when packs/quizzes change, so the dropdowns never go stale (including
  // right after deleting a pack).
  useEffect(() => {
    return subscribeManifest(setManifest, (e) => setErr(e.message));
  }, []);

  useEffect(() => {
    return watchAuth((u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  // Check edit permissions whenever the signed-in user changes. Non-admins see
  // only their UID (so they can request access) instead of the full editor.
  useEffect(() => {
    if (!user) {
      setIsAdminUser(false);
      setAdminChecked(true);
      return;
    }
    let cancelled = false;
    setAdminChecked(false);
    isCurrentUserAdmin(user)
      .then((ok) => {
        if (!cancelled) {
          setIsAdminUser(ok);
          setAdminChecked(true);
        }
      })
      .catch(() => {
        // Never leave the page stuck on "Checking permissions...".
        if (!cancelled) {
          setIsAdminUser(false);
          setAdminChecked(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleSignIn() {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (e) {
      setAuthError(e.message);
    }
  }

  // Load an existing quiz's questions + metadata when it's selected.
  useEffect(() => {
    if (quizMode !== "existing" || !existingQuizId || !existingPackId || !manifest) {
      setExistingQuiz(null);
      return;
    }
    const pack = manifest.packs.find((p) => p.id === existingPackId);
    const entry = pack?.quizzes.find((q) => q.id === existingQuizId);
    if (!entry) {
      setExistingQuiz(null);
      return;
    }
    loadQuiz(entry.file)
      .then((data) => {
        setExistingQuiz(data);
        setFacts(questionsToFacts(data.questions || []));
        const metaRows = data.metadata
          ? Object.entries(data.metadata).map(([label, value]) => ({
              label,
              value: String(value),
            }))
          : [];
        setNewQuiz((prev) => ({
          ...prev,
          emoji: data.emoji || "",
          description: data.description || "",
          metadata: metaRows,
        }));
      })
      .catch((e) => setErr(e.message));
  }, [quizMode, existingQuizId, existingPackId, manifest]);

  if (!authReady) return <div className="status">Loading...</div>;

  if (!user) {
    return (
      <div>
        <h2 className="section-title">Add content</h2>
        <div className="card">
          <p className="small">Sign in to create or edit content. Everyone else can only play.</p>
          <button className="btn primary" onClick={handleSignIn}>
            Sign in with Google
          </button>
          {authError && (
            <div className="status error" style={{ marginTop: 12 }}>
              {authError}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!adminChecked) return <div className="status">Checking permissions...</div>;

  if (!isAdminUser) {
    return (
      <div>
        <h2 className="section-title">Add content</h2>
        <div className="card">
          <p className="small">
            You&apos;re signed in, but you don&apos;t have permission to create or
            edit content. Send your UID below to an admin to be added.
          </p>
          <div className="field">
            <label>Your UID</label>
            <input
              type="text"
              readOnly
              value={user.uid}
              onFocus={(e) => e.target.select()}
            />
          </div>
          {user.email && (
            <p className="small">Signed in as {user.email}</p>
          )}
          <button type="button" className="btn ghost" onClick={signOutUser}>
            Sign out
          </button>
        </div>
      </div>
    );
  }

  if (err) return <div className="status error">Couldn&apos;t load data: {err}</div>;
  if (!manifest) return <div className="status">Loading...</div>;

  const currentPack =
    packMode === "existing" ? manifest.packs.find((p) => p.id === existingPackId) : null;

  function selectPackMode(mode) {
    setPackMode(mode);
    // A new pack has no existing quizzes, so it must get a new quiz.
    if (mode === "new") setQuizMode("new");
  }

  function selectExistingPack(packId) {
    setExistingPackId(packId);
    // Changing packs invalidates the quiz selection and the pack edits.
    setExistingQuizId("");
    setExistingQuiz(null);
    setFacts([]);
    const pack = manifest.packs.find((p) => p.id === packId);
    setPackEdits(
      pack
        ? {
            title: pack.title || "",
            emoji: pack.emoji || "",
            description: pack.description || "",
            topic: pack.topic || "",
          }
        : null,
    );
  }

  async function handleUpdatePack() {
    if (!currentPack || !packEdits) return;
    if (!packEdits.title.trim()) {
      return setStatus({ type: "error", message: "Pack title is required." });
    }
    setSaving(true);
    setStatus(null);
    try {
      const pack = {
        id: currentPack.id,
        title: packEdits.title.trim(),
        emoji: packEdits.emoji.trim(),
        description: packEdits.description.trim(),
        topic: packEdits.topic.trim() ? autoCapitalize(packEdits.topic.trim()) : "",
      };
      await savePack(pack);
      setStatus({
        type: "success",
        message: `Updated pack "${pack.title}".`,
      });
    } catch (e) {
      setStatus({ type: "error", message: e.message });
    } finally {
      setSaving(false);
    }
  }

  function selectQuizMode(mode) {
    setQuizMode(mode);
    if (mode === "new") {
      setExistingQuizId("");
      setExistingQuiz(null);
      setFacts([]);
      setNewQuiz({ title: "", emoji: "", description: "", metadata: [] });
    }
  }

  function selectExistingQuiz(quizId) {
    setExistingQuizId(quizId);
    if (!quizId) {
      setExistingQuiz(null);
      setFacts([]);
    }
  }

  function resetForm() {
    setPackMode("new");
    setExistingPackId("");
    setNewPack({ title: "", emoji: "", description: "", topic: "" });
    setQuizMode("new");
    setExistingQuizId("");
    setExistingQuiz(null);
    setNewQuiz({ title: "", emoji: "", description: "", metadata: [] });
    setFacts([]);
  }

  // Permanently removes the selected pack, all of its quizzes, and every
  // question inside them.
  async function handleDeletePack() {
    if (!currentPack) return;
    const count = currentPack.quizzes.length;
    const msg = count > 0
      ? `Delete pack "${currentPack.title}" and its ${count} quiz${count === 1 ? "" : "zes"}? All questions in them will be permanently removed. This cannot be undone.`
      : `Delete empty pack "${currentPack.title}"? This cannot be undone.`;
    if (!window.confirm(msg)) return;

    setDeleting(true);
    setStatus(null);
    try {
      await deletePack(currentPack.id);
      setStatus({ type: "success", message: `Deleted pack "${currentPack.title}".` });
      setExistingPackId("");
      setExistingQuiz(null);
      setFacts([]);
      setNewQuiz({ title: "", emoji: "", description: "", metadata: [] });
    } catch (e) {
      setStatus({ type: "error", message: e.message });
    } finally {
      setDeleting(false);
    }
  }

  // Permanently removes the selected quiz and every question inside it. The
  // pack itself (and its other quizzes) is untouched.
  async function handleDeleteQuiz() {
    if (!currentPack || !existingQuizId) return;
    const quiz = currentPack.quizzes.find((q) => q.id === existingQuizId);
    const title = quiz?.title || existingQuizId;
    if (
      !window.confirm(
        `Delete quiz "${title}" and all of its questions? This cannot be undone.`,
      )
    ) {
      return;
    }

    setDeleting(true);
    setStatus(null);
    try {
      await deleteQuiz(currentPack.id, existingQuizId);
      setStatus({ type: "success", message: `Deleted quiz "${title}".` });
      setExistingQuizId("");
      setExistingQuiz(null);
      setFacts([]);
      setNewQuiz({ title: "", emoji: "", description: "", metadata: [] });
      setQuizMode("new");
    } catch (e) {
      setStatus({ type: "error", message: e.message });
    } finally {
      setDeleting(false);
    }
  }

  // Assembles the pack document from the new-pack form fields (shared by
  // full save and pack-only save).
  function buildNewPackDoc(packId) {
    const pack = { id: packId, title: newPack.title.trim() };
    if (newPack.emoji.trim()) pack.emoji = newPack.emoji.trim();
    if (newPack.description.trim()) pack.description = newPack.description.trim();
    if (newPack.topic.trim()) pack.topic = autoCapitalize(newPack.topic.trim());
    return pack;
  }

  // Creates just the pack document, with no quiz inside it. Useful for
  // setting up packs (e.g. "Movies") before writing their quizzes.
  async function savePackOnly() {
    if (!user) {
      return setStatus({ type: "error", message: "Sign in to save." });
    }
    if (!newPack.title.trim()) {
      return setStatus({ type: "error", message: "New pack needs a title." });
    }
    setSaving(true);
    setStatus(null);
    try {
      const packId = uniqueId(
        slugify(newPack.title),
        manifest.packs.map((p) => p.id),
      );
      await savePack(buildNewPackDoc(packId));
      setStatus({
        type: "success",
        message: `Created pack "${newPack.title.trim()}". Pick it under Existing pack to add quizzes.`,
      });
      resetForm();
    } catch (e) {
      setStatus({ type: "error", message: e.message });
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    setStatus(null);

    if (!user) {
      return setStatus({ type: "error", message: "Sign in to save." });
    }
    if (packMode === "new" && !newPack.title.trim()) {
      return setStatus({ type: "error", message: "New pack needs a title." });
    }
    if (packMode === "existing" && !existingPackId) {
      return setStatus({ type: "error", message: "Choose an existing pack." });
    }
    if (quizMode === "new" && !newQuiz.title.trim()) {
      return setStatus({ type: "error", message: "New quiz needs a title." });
    }
    if (quizMode === "existing" && !existingQuizId) {
      return setStatus({ type: "error", message: "Choose an existing quiz." });
    }
    // A quiz may be saved with zero questions (empty questions array) so
    // shells can be created ahead of time; empty out the validation loop.
    for (let i = 0; i < facts.length; i += 1) {
      const msg = validateFact(facts[i]);
      if (msg) return setStatus({ type: "error", message: `Question ${i + 1}: ${msg}` });
    }

    setSaving(true);
    try {
      // Resolve the pack, creating a new pack document when needed.
      let packId;
      if (packMode === "new") {
        packId = uniqueId(slugify(newPack.title), manifest.packs.map((p) => p.id));
        await savePack(buildNewPackDoc(packId));
      } else {
        packId = existingPackId;
      }
      const targetPack = manifest.packs.find((p) => p.id === packId);

      // Resolve the quiz id and its base data.
      let quizId;
      let baseTitle;
      let baseSchema = SCHEMA_VERSION;
      if (quizMode === "existing") {
        quizId = existingQuizId;
        const base = existingQuiz || (await loadQuiz(`${packId}/${quizId}`));
        baseTitle = base.title || quizId;
        baseSchema = base.schemaVersion || SCHEMA_VERSION;
      } else {
        const takenQuizIds = targetPack ? targetPack.quizzes.map((q) => q.id) : [];
        quizId = uniqueId(slugify(newQuiz.title), takenQuizIds);
        baseTitle = newQuiz.title.trim();
      }

      // Every card gets a stable cardId (the Add-content grouping key) before
      // questions are built. Existing cards carry theirs from the loaded
      // questions; new cards derive one from the question text. factId stays
      // the player-side "related questions" key and is stamped as-is.
      const takenCards = new Set(facts.map((f) => f.cardId).filter(Boolean));
      const cards = facts.map((f) => {
        if ((f.cardId || "").trim()) return f;
        const cardId = uniqueId(
          slugify(f.question.trim() || f.tf.statement.trim() || "card"),
          [...takenCards],
        );
        takenCards.add(cardId);
        return { ...f, cardId };
      });

      // Expand each fact into one question per enabled format. Existing
      // questions keep their IDs; new ones get the next `<quizId>-NNN` id.
      const usedIds = new Set();
      for (const f of cards) {
        for (const key of ["tf", "mc", "ft"]) {
          if (f[key].enabled && f[key].existingId) usedIds.add(f[key].existingId);
        }
        // Derived true/false variants each carry their own stored id.
        for (const v of f.tf.existingVariants || []) {
          if (v.id) usedIds.add(v.id);
        }
      }
      const assignId = (existingId) => {
        if (existingId) return existingId;
        const id = nextQuestionId(quizId, usedIds);
        usedIds.add(id);
        return id;
      };
      const built = [];
      for (const f of cards) {
        built.push(...buildFactQuestions(f, assignId));
      }

      // Assemble and write the quiz document (questions embedded).
      const quizDoc = {
        schemaVersion: baseSchema,
        packId,
        title: baseTitle,
        questions: built,
      };
      if (newQuiz.emoji.trim()) {
        quizDoc.emoji = newQuiz.emoji.trim();
      }
      if (newQuiz.description.trim()) {
        quizDoc.description = newQuiz.description.trim();
      }
      const meta = metadataObject(newQuiz.metadata);
      if (Object.keys(meta).length) quizDoc.metadata = meta;

      await saveQuiz(packId, { id: quizId, ...quizDoc });

      setStatus({
        type: "success",
        message: `Saved to Firestore: packs/${packId}/quizzes/${quizId}`,
      });
      resetForm();
    } catch (e) {
      setStatus({ type: "error", message: e.message });
    } finally {
      setSaving(false);
    }
  }

  const isExistingFact = (f) =>
    !!f.tf.existingId ||
    !!f.mc.existingId ||
    !!f.ft.existingId ||
    (f.tf.existingVariants || []).length > 0;
  const existingCount = facts.filter(isExistingFact).length;
  const newCount = facts.length - existingCount;

  function addQuestion() {
    setFacts((fs) => [...fs, emptyDraft()]);
    setScrollToIndex(facts.length);
  }

  return (
    <div>
      <h2 className="section-title">
        Add content
        <button
          type="button"
          className="info-button"
          onClick={() => setShowHelp(true)}
          aria-label="How to fill out packs, quizzes, and questions"
          title="How to add content"
        >
          <em>i</em>
        </button>
      </h2>
      <p className="small">
        Pick or create a pack, then a quiz (always required, choose an existing
        one or create a new one). Each question can offer several answer formats
        at once. IDs are generated for you.
      </p>

      <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />

      <div className="card">
        <div className="progress-row">
          <span className="small">Signed in as {user.email}</span>
          <button type="button" className="btn ghost small" onClick={signOutUser}>
            Sign out
          </button>
        </div>
        <div className="field">
          <label>Your admin UID</label>
          <input
            type="text"
            readOnly
            value={user.uid}
            onFocus={(e) => e.target.select()}
          />
        </div>
      </div>

      <AdminsPanel />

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
          <>
            <div className="field">
              <label>Choose pack</label>
              <select value={existingPackId} onChange={(e) => selectExistingPack(e.target.value)}>
                <option value="">Select...</option>
                {manifest.packs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            {currentPack && packEdits && (
              <>
                <p className="small" style={{ marginBottom: 10 }}>
                  Edit pack details (title, emoji, description, topic):
                </p>
                <div className="field">
                  <label>Title</label>
                  <input
                    type="text"
                    value={packEdits.title}
                    onChange={(e) =>
                      setPackEdits({ ...packEdits, title: e.target.value })
                    }
                  />
                </div>
                <div className="inline">
                  <div className="field">
                    <label>Emoji (optional)</label>
                    <input
                      type="text"
                      value={packEdits.emoji}
                      onChange={(e) =>
                        setPackEdits({ ...packEdits, emoji: e.target.value })
                      }
                      placeholder="🌍"
                    />
                  </div>
                  <div className="field">
                    <label>Description (optional)</label>
                    <input
                      type="text"
                      value={packEdits.description}
                      onChange={(e) =>
                        setPackEdits({ ...packEdits, description: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="field">
                  <label>Topic (optional)</label>
                  <input
                    type="text"
                    value={packEdits.topic}
                    onChange={(e) =>
                      setPackEdits({ ...packEdits, topic: autoCapitalize(e.target.value) })
                    }
                    placeholder="e.g. Movies, Shows, Geography"
                  />
                  <span className="small">
                    Packs with the same topic group together under that filter
                    chip on the packs page. Clear it to remove the topic.
                  </span>
                </div>
                <div className="field">
                  <button
                    type="button"
                    className="btn ghost small"
                    disabled={saving || deleting}
                    onClick={handleUpdatePack}
                  >
                    Update pack
                  </button>
                </div>
                <div className="field">
                  <label>Danger zone</label>
                <button
                  type="button"
                  className="btn danger small"
                  disabled={saving || deleting}
                  onClick={handleDeletePack}
                >
                  Delete pack{currentPack.quizzes.length > 0 ? ` + ${currentPack.quizzes.length} quiz${currentPack.quizzes.length === 1 ? "" : "zes"}` : ""}
                </button>
              </div>
                </>
              )}
          </>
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
            <div className="field">
              <label>Topic (optional)</label>
              <input
                type="text"
                value={newPack.topic}
                onChange={(e) =>
                  setNewPack({ ...newPack, topic: autoCapitalize(e.target.value) })
                }
                placeholder="e.g. Movies, Shows, Geography"
              />
              <span className="small">
                Shown as a filter chip on the packs page so players can find
                packs by topic.
              </span>
            </div>
            <div className="field">
              <button
                type="button"
                className="btn ghost small"
                disabled={saving}
                onClick={savePackOnly}
              >
                Save pack without a quiz
              </button>
              <span className="small">
                Creates the pack now; add quizzes to it later via Existing
                pack.
              </span>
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
                onClick={() => selectQuizMode("existing")}
              >
                Existing quiz
              </button>
            )}
            <button
              type="button"
              className={`chip ${quizMode === "new" ? "active" : ""}`}
              onClick={() => selectQuizMode("new")}
            >
              New quiz
            </button>
          </div>
        </div>

        {quizMode === "existing" && (
          <div className="field">
            <label>Choose quiz</label>
            <select
              value={existingQuizId}
              onChange={(e) => selectExistingQuiz(e.target.value)}
            >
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
            <div className="inline">
              <div className="field">
                <label>Emoji (optional)</label>
                <input
                  type="text"
                  value={newQuiz.emoji}
                  onChange={(e) => setNewQuiz({ ...newQuiz, emoji: e.target.value })}
                  placeholder="🏛️"
                />
              </div>
              <div className="field">
                <label>Title</label>
                <input
                  type="text"
                  value={newQuiz.title}
                  onChange={(e) => setNewQuiz({ ...newQuiz, title: e.target.value })}
                  placeholder="e.g. European Capitals"
                />
              </div>
            </div>
          </>
        )}

        {/* Emoji shown for existing quizzes too (new ones use the inline row
            above so it sits next to Title like the pack form). */}
        {quizMode === "existing" && existingQuiz && (
          <div className="field">
            <label>Emoji (optional)</label>
            <input
              type="text"
              value={newQuiz.emoji}
              onChange={(e) => setNewQuiz({ ...newQuiz, emoji: e.target.value })}
              placeholder="🏛️"
            />
          </div>
        )}

        {/* Description shown for both new and existing quizzes */}
        {(quizMode === "new" || (quizMode === "existing" && existingQuiz)) && (
          <div className="field">
            <label>Description (optional)</label>
            <input
              type="text"
              value={newQuiz.description}
              onChange={(e) =>
                setNewQuiz({ ...newQuiz, description: e.target.value })
              }
              placeholder="e.g. Capitals from across the continent"
            />
          </div>
        )}

        {/* Metadata editor shown for both new and existing quizzes */}
        {(quizMode === "new" || (quizMode === "existing" && existingQuiz)) && (
          <MetadataEditor
            value={newQuiz.metadata}
            onChange={(metadata) => setNewQuiz({ ...newQuiz, metadata })}
          />
        )}

        {/* Danger zone sits below metadata so destructive actions are the
            last thing in the quiz card, away from the fields being edited. */}
        {quizMode === "existing" && currentPack && existingQuizId && existingQuiz && (
          <div className="field">
            <label>Danger zone</label>
            <button
              type="button"
              className="btn danger small"
              disabled={saving || deleting}
              onClick={handleDeleteQuiz}
            >
              Delete quiz + all its questions
            </button>
          </div>
        )}
      </div>

      <div className="card">
        <div className="progress-row">
          <strong>
            Questions
            {existingCount > 0 && (
              <span className="small" style={{ marginLeft: 8 }}>
                ({existingCount} existing, {newCount} new)
              </span>
            )}
          </strong>
          <button
            type="button"
            className="btn ghost small"
            onClick={addQuestion}
          >
            + Add question
          </button>
        </div>
        {facts.length === 0 && (
          <p className="small">
            {quizMode === "existing"
              ? "Select a quiz to load its questions, or add new ones. Saving with no questions empties the quiz."
              : "No questions yet. Add some, or save now to create the quiz empty and fill it in later."}
          </p>
        )}
        {facts.map((f, i) => (
          <FactForm
            key={
              f.mc.existingId ||
              f.tf.existingId ||
              f.ft.existingId ||
              f.tf.existingVariants?.[0]?.id ||
              `new-${i}`
            }
            index={i}
            value={f}
            knownCategories={knownCategories}
            ref={i === facts.length - 1 ? newCardRef : undefined}
            onChange={(v) => setFacts((fs) => fs.map((x, idx) => (idx === i ? v : x)))}
            onRemove={() => {
              if (isExistingFact(f) && !window.confirm("Delete this question? This cannot be undone after saving.")) {
                return;
              }
              setFacts((fs) => fs.filter((_, idx) => idx !== i));
            }}
          />
        ))}
      </div>

      {status && <div className={`status ${status.type}`}>{status.message}</div>}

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
