// Reads the local JSON data described in public/data.
// BASE_URL keeps paths correct whether served at "/" locally or under a
// subpath on Firebase Hosting.
const DATA_ROOT = `${import.meta.env.BASE_URL}data/`;

async function fetchJson(path) {
  const res = await fetch(`${DATA_ROOT}${path}`);
  if (!res.ok) {
    throw new Error(`Failed to load ${path}: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

// Loads the manifest that lists every quiz plus shared config.
export function loadManifest() {
  return fetchJson("index.json");
}

// Loads a single quiz file. `file` is the path from the manifest entry,
// e.g. "quizzes/star-trek-the-motion-picture.json".
export function loadQuiz(file) {
  return fetchJson(file);
}

// Resolves a question's media src (relative to the data root) into a URL the
// browser can load.
export function mediaUrl(src) {
  return `${DATA_ROOT}${src}`;
}
