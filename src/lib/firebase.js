// Firebase app + Firestore initialization.
// Config comes from VITE_FIREBASE_* env vars (see .env). These values are
// client identifiers, not secrets; access is controlled by Firestore rules.
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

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
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
