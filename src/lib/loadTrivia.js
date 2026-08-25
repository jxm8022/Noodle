// Reads trivia content from Firestore.
//
// Data model:
//   packs/{packId}                     -> { title, emoji?, description? }
//   packs/{packId}/quizzes/{quizId}    -> { title, metadata?, questions: [...] }
//
// The UI expects a manifest shaped like the old index.json, so loadManifest()
// rebuilds that shape and uses a synthetic "<packId>/<quizId>" `file` key that
// loadQuiz() knows how to resolve.
import { db } from "./firebase.js";
import { collection, doc, getDoc, getDocs, orderBy, query } from "firebase/firestore";

// App chrome that used to live at the top of index.json. Content is in
// Firestore now; these are static presentation values.
const APP_INFO = {
  title: "Noodle",
  description: "Trivia for the curious. Pick a pack and test yourself.",
  difficulties: ["easy", "medium", "hard"],
};

export async function loadManifest() {
  const packsSnap = await getDocs(query(collection(db, "packs"), orderBy("title")));
  const packs = [];
  for (const packDoc of packsSnap.docs) {
    const p = packDoc.data();
    const quizzesSnap = await getDocs(
      query(collection(db, "packs", packDoc.id, "quizzes"), orderBy("title")),
    );
    const quizzes = quizzesSnap.docs.map((qd) => ({
      id: qd.id,
      title: qd.data().title || qd.id,
      file: `${packDoc.id}/${qd.id}`,
    }));
    const pack = { id: packDoc.id, title: p.title || packDoc.id, quizzes };
    if (p.emoji) pack.emoji = p.emoji;
    if (p.description) pack.description = p.description;
    packs.push(pack);
  }
  return { ...APP_INFO, packs };
}

// `file` is the synthetic "<packId>/<quizId>" key from loadManifest().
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
