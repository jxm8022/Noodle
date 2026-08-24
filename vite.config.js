import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import dataApi from "./dev-data-api.js";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), dataApi()],
});
