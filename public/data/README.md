# Trivia data

Local JSON data for Noodle, a multi-topic trivia app. Designed to be read by a
React app now (fetch static files) and to migrate cleanly to Firestore later
(packs → a `packs` collection, each quiz file → a document).

## Layout

```
data/
├── index.json                 # catalog: packs, each listing its quizzes
├── quizzes/
│   └── star-trek/             # one folder per pack
│       ├── the-motion-picture.json
│       └── the-next-generation.json
├── media/
│   └── star-trek/             # images referenced by image-based questions
└── schema/                    # JSON Schemas for editor validation
    ├── manifest.schema.json
    └── quiz.schema.json
```

## How the app reads it

1. Fetch `index.json` first. Static hosting (Firebase) can't list a directory,
   so the catalog is the source of truth for which packs and quizzes exist.
2. Pick a pack, then a quiz; fetch that quiz's `file` (a path relative to this
   `data/` root).
3. Render each question by its `type`.

## Catalog — `index.json`

| Field | Meaning |
| --- | --- |
| `schemaVersion` | Data-format version, bump on breaking changes. |
| `title`, `description` | App-level labels. |
| `difficulties` | Allowed difficulty values (shared across packs). |
| `packs[]` | One entry per topic pack. |

Each pack:

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Stable pack id (also used as the quiz folder name). |
| `title` | yes | Pack display name. |
| `description` | no | Short blurb shown in the picker. |
| `emoji` | no | Optional icon shown next to the title. |
| `quizzes[]` | yes | Each: `id`, `title`, and `file`. The question count is computed from the quiz data, not stored here. |

## Quiz files

Each file has `schemaVersion`, `id`, optional `packId`, `title`, an optional
`metadata` object, and a `questions` array.

`metadata` is an optional map of label → value (string or number) shown on the
quiz setup screen before play, e.g.:

```json
"metadata": { "Released": "1979", "Director": "Robert Wise" }
```

Every question shares these fields:

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Stable unique id, prefixed by quiz id (e.g. `tmp-001`). Used as the React key and for scoring/progress. |
| `type` | yes | `multiple-choice`, `true-false`, or `free-text`. |
| `prompt` | yes | The question text. |
| `difficulty` | yes | One of `index.json.difficulties`. |
| `points` | yes | Points awarded when correct. |
| `category` | yes | Free-form tag (pack-specific). |
| `factId` | no | Groups questions that ask the **same fact in different formats** (see below). |
| `explanation` | no | Shown after answering. |
| `media` | no | Optional image: `{ "type": "image", "src": "media/<pack>/<file>", "alt": "..." }`. Add this to any question to make it image-based. |

Type-specific fields:

- **multiple-choice**: `options` (array of `{ id, text }`) and `correctOptionId`.
- **true-false**: `correctAnswer` (boolean).
- **free-text**: `acceptedAnswers` (array of accepted strings) and optional
  `caseSensitive` (default treat as false). List common variants so grading
  isn't brittle.

## Facts asked in multiple formats (`factId`)

The same underlying fact can be asked as an easy true/false, a medium
multiple-choice, or a hard fill-in-the-blank. Author each as a normal question
but give them a shared `factId`, and set each variant's own `type`,
`difficulty`, and `points`:

```json
{ "id": "tmp-director-tf", "factId": "tmp-director", "type": "true-false",
  "prompt": "Robert Wise directed Star Trek: The Motion Picture.",
  "difficulty": "easy", "points": 50, "category": "production", "correctAnswer": true }
{ "id": "tmp-director-mc", "factId": "tmp-director", "type": "multiple-choice",
  "prompt": "Who directed Star Trek: The Motion Picture?",
  "difficulty": "medium", "points": 100, "category": "production", "options": [ ... ], "correctOptionId": "b" }
{ "id": "tmp-director-ft", "factId": "tmp-director", "type": "free-text",
  "prompt": "Who directed Star Trek: The Motion Picture?",
  "difficulty": "hard", "points": 150, "category": "production", "acceptedAnswers": ["Robert Wise"] }
```

At runtime a fact collapses to **one question per run** (`src/lib/session.js`):

- With a **type** filter, the player gets that format's variant of each fact.
- With a **difficulty** filter, they get the matching variant.
- With **no filter**, one format is chosen at random per fact, so the run varies
  each play and no fact repeats.

The quiz list shows this collapsed count (distinct facts + standalone questions),
computed from the data so it always matches the setup screen.

## Adding a new pack

1. Create `quizzes/<pack-id>/` and add one or more quiz files.
2. Add a pack entry to `index.json.packs` with `id`, `title`, optional
   `emoji`/`description`, and a `quizzes[]` list pointing at those files.

## Adding a quiz to an existing pack

1. Create `quizzes/<pack-id>/<slug>.json` following an existing file.
2. Give the quiz a short `id`; prefix every question id with it (`<id>-001`, ...).
3. Add a matching entry to that pack's `quizzes[]` with the correct `id`,
   `title`, and `file`. The question count is derived automatically.
4. Keep `difficulty` within the list in `index.json`.
5. If you add an image question, drop the image in `media/<pack-id>/` and
   reference it via `media.src`.

## Validation

The files in `schema/` are JSON Schema (draft-07). Most editors validate a JSON
file against a schema via a `$schema` reference or a workspace mapping, or you
can validate in CI with a tool like `ajv`.
