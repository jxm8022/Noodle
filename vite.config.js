import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
// Note: no manualChunks here. The Firebase modules split naturally —
// firestore/app land in the main chunk (players need them) while
// firebase/auth is only reachable through the lazily-loaded Editor, so it
// ends up in the editor chunk that players never download.
//
// chunkSizeWarningLimit is raised to 800 kB because the main chunk is mostly
// the Firestore SDK (~700 kB minified / ~196 kB gzip in Firebase v12), which
// the app genuinely needs on every page for live manifest updates. The
// smaller alternative (firestore/lite) lacks onSnapshot and can't be used.
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 800,
  },
});
