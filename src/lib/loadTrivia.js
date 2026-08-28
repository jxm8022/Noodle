// Reads trivia content from Firestore.
//
// Data model:
//   packs/{packId}                     -> { title, emoji?, description? }
//   packs/{packId}/quizzes/{quizId}    -> { title, metadata?, questions: [...] }
//
// The UI expects a manifest shaped like the old index.json. subscribeManifest()
// rebuilds that shape and uses a synthetic "<packId>/<quizId>" `file` key that
// loadQuiz() knows how to resolve.
import { db } from "./firebase.js";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";

// App chrome that used to live at the top of index.json. Content is in
// Firestore now; these are static presentation values.
const APP_INFO = {
  title: "Noodle",
  description: "Trivia for the curious. Pick a pack and test yourself.",
  difficulties: ["easy", "medium", "hard"],
};

// Live manifest subscription. Fires onData immediately from the on-device
// cache (instant first paint, no network wait) and again automatically
// whenever packs or quizzes change on the server, so packs added or deleted
// in the Editor (or by another admin) show up everywhere within ~a second —
// no manual refresh, no polling. Returns an unsubscribe function.
export function subscribeManifest(onData, onError) {
  const quizUnsubs = new Map(); // packId -> unsubscribe for its quizzes listener
  const quizLists = new Map(); // packId -> [{ id, title, file }]

  function assemble(packDocs) {
    const packs = [];
    for (const packDoc of packDocs) {
      const p = packDoc.data();
      const pack = {
        id: packDoc.id,
        title: p.title || packDoc.id,
        quizzes: quizLists.get(packDoc.id) || [],
      };
      if (p.emoji) pack.emoji = p.emoji;
      if (p.description) pack.description = p.description;
      if (p.topic) pack.topic = p.topic;
      packs.push(pack);
    }
    onData({ ...APP_INFO, packs });
  }

  const packsUnsub = onSnapshot(
    query(collection(db, "packs"), orderBy("title")),
    (packsSnap) => {
      // Keep the per-pack quizzes listeners in sync with the pack list.
      const ids = new Set(packsSnap.docs.map((d) => d.id));
      for (const [id, unsub] of quizUnsubs) {
        if (!ids.has(id)) {
          unsub();
          quizUnsubs.delete(id);
          quizLists.delete(id);
        }
      }
      for (const packDoc of packsSnap.docs) {
        if (!quizUnsubs.has(packDoc.id)) {
          quizUnsubs.set(
            packDoc.id,
            onSnapshot(
              query(collection(db, "packs", packDoc.id, "quizzes"), orderBy("title")),
              (quizSnap) => {
                quizLists.set(
                  packDoc.id,
                  quizSnap.docs.map((qd) => {
                    const entry = {
                      id: qd.id,
                      title: qd.data().title || qd.id,
                      file: `${packDoc.id}/${qd.id}`,
                    };
                    if (qd.data().description) {
                      entry.description = qd.data().description;
                    }
                    if (qd.data().emoji) {
                      entry.emoji = qd.data().emoji;
                    }
                    return entry;
                  }),
                );
                assemble(packsSnap.docs);
              },
              onError,
            ),
          );
        }
      }
      assemble(packsSnap.docs);
    },
    onError,
  );

  return () => {
    packsUnsub();
    for (const unsub of quizUnsubs.values()) unsub();
  };
}

// `file` is the synthetic "<packId>/<quizId>" key from subscribeManifest().
export async function loadQuiz(file) {
  const [packId, quizId] = String(file).split("/");
  const snap = await getDoc(doc(db, "packs", packId, "quizzes", quizId));
  if (!snap.exists()) throw new Error(`Quiz not found: ${file}`);
  return { id: snap.id, packId, ...snap.data() };
}

// Media stores an absolute URL (e.g. Cloud Storage download URL). Pass those
// through; otherwise resolve against the old data root for any legacy paths.
export function mediaUrl(src) {
  if (/^https?:\/\//i.test(src)) return src;
  return `${import.meta.env.BASE_URL}data/${src}`;
}
