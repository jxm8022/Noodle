// Thin wrapper around Firebase Auth for the admin-only Editor. Reading content
// is public; only a signed-in admin (enforced by Firestore rules on their UID)
// can write.
import { auth, googleProvider } from "./firebase-auth.js";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";

// Subscribes to auth state; calls cb(user|null). Returns an unsubscribe fn.
export function watchAuth(cb) {
  return onAuthStateChanged(auth, cb);
}

export function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export function signOutUser() {
  return signOut(auth);
}
