# Noodle

A multi-topic trivia app built with React + Vite. It reads local JSON quiz
packs and is set up to deploy to Firebase Hosting. Use your noodle.

## Stack

- React 18 + Vite
- Trivia data as static JSON under `public/data/` (see `public/data/README.md`)
- No backend yet; a clean path to Firestore later

## Getting started

```bash
npm install
npm run dev        # local dev server
npm run build      # production build to dist/
npm run preview    # preview the production build
```

## How it works

1. On load, the app fetches `public/data/index.json` (the catalog) to list packs.
2. Picking a pack shows its quizzes; picking a quiz fetches its file
   (e.g. `data/quizzes/star-trek/the-motion-picture.json`).
3. `src/lib/scoring.js` grades each answer by question type; the UI shows
   feedback and a final score.

Key modules:

| Path | Role |
| --- | --- |
| `src/lib/loadTrivia.js` | Fetches the catalog and quiz files (BASE_URL-aware). |
| `src/lib/scoring.js` | Pure grading/scoring logic (unit-testable). |
| `src/components/PackList.jsx` | Topic (pack) picker. |
| `src/components/QuizList.jsx` | Quiz picker within a pack. |
| `src/components/QuestionCard.jsx` | Renders + grades a single question of any type. |
| `src/components/Results.jsx` | Score + per-question review. |
| `src/App.jsx` | packs → quizzes → play → results flow. |

## Adding content

Two ways:

1. **Editor page (local dev).** Run `npm run dev` and open the app, then click
   **Add content** in the header (or visit `#editor`). Pick or create a pack,
   then a quiz (always required, existing or new); questions are optional
   (multiple-choice, true/false, or fill-in-the-blank). IDs are generated for
   you and the JSON is written into
   `public/data/` by a dev-only endpoint (`dev-data-api.js`, a Vite plugin).
   The editor is a local authoring tool: on a static production build there is
   no write endpoint, so it falls back to letting you download the generated
   JSON files to drop into `public/data/` yourself.
2. **By hand.** Edit the JSON under `public/data/` directly. See
   `public/data/README.md` for the schema and steps.

Either way, run `npm run build` and redeploy to publish the changes.

## Deploy to Firebase Hosting

```bash
npm install -g firebase-tools   # once
firebase login
# set your project id in .firebaserc (replace the placeholder)
npm run build
firebase deploy --only hosting
```

`firebase.json` serves the built `dist/` and rewrites all routes to
`index.html` (single-page app).

## Later: moving data to Firestore

The catalog/quiz split maps directly: packs become a `packs` collection, each
quiz file becomes a document (optionally in a `quizzes` subcollection). Swap the
fetches in `src/lib/loadTrivia.js` for Firestore reads; the components and
scoring stay the same.
