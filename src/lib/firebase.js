// Firebase app + Firestore initialization.
// Config comes from VITE_FIREBASE_* env vars (see .env). These values are
// client identifiers, not secrets; access is controlled by Firestore rules.
//
// Auth lives in firebase-auth.js (not here) so that the Firebase Auth SDK is
// only bundled into the lazily-loaded Editor chunk; players never download it.
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const missing = ["apiKey", "projectId", "appId"].filter((k) => !firebaseConfig[k]);
if (missing.length) {
  throw new Error(
    `Missing Firebase config (${missing.join(", ")}). Set VITE_FIREBASE_* in .env and restart the dev server.`,
  );
}

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
