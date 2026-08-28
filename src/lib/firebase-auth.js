// Firebase Auth initialization, split from firebase.js so the Auth SDK is
// only bundled where it's used (the Editor). Imported by src/lib/auth.js,
// which itself is only reachable from the lazily-loaded Editor route.
import { app } from "./firebase.js";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
