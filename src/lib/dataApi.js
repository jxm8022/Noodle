// Writes trivia content to Firestore for the Editor page.
import { db } from "./firebase.js";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";

// Creates or updates a pack document. Merges so editing a pack doesn't wipe
// unrelated fields.
export async function savePack(pack) {
  const { id, ...rest } = pack;
  await setDoc(doc(db, "packs", id), rest, { merge: true });
}

// Creates or replaces a quiz document. Questions are embedded in the doc, so a
// full replace is what we want when saving the editor's question set.
export async function saveQuiz(packId, quiz) {
  const { id, ...rest } = quiz;
  await setDoc(doc(db, "packs", packId, "quizzes", id), rest);
}

// --- Admin allowlist (docs in the `admins` collection, keyed by Auth UID) ---
// The owner (see firestore.rules) is always an admin and won't appear here.

export async function listAdmins() {
  const snap = await getDocs(collection(db, "admins"));
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
}

export async function addAdmin(uid, data = {}) {
  await setDoc(doc(db, "admins", uid), { ...data, addedAt: serverTimestamp() });
}

export async function removeAdmin(uid) {
  await deleteDoc(doc(db, "admins", uid));
}
