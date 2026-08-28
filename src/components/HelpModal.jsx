import { useEffect } from "react";

// Help modal for the Add-content page: explains the pack -> quiz -> question
// hierarchy and the answer-format options. Opened by the italicized ⓘ button
// next to the page title; closes on Escape or the backdrop.
export default function HelpModal({ open, onClose }) {
  // Escape closes; lock page scroll while open.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="help-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="help-modal" role="dialog" aria-modal="true" aria-label="How to add content">
        <div className="help-header">
          <h3>How to add content</h3>
          <button
            type="button"
            className="btn ghost small"
            onClick={onClose}
            aria-label="Close help"
          >
            &times;
          </button>
        </div>

        <div className="help-body">
          <h4>The hierarchy</h4>
          <p>
            Content is organized as <strong>Packs &rarr; Quizzes &rarr; Questions</strong>.
            A pack (e.g. "Movies") groups related quizzes; a quiz (e.g. "Star Wars:
            A New Hope") holds the questions; players can play one quiz or a
            whole pack.
          </p>

          <h4>Packs</h4>
          <ul>
            <li>
              <strong>New pack:</strong> a title (required) plus optional emoji,
              description, and <strong>topic</strong>. The topic is what players
              filter by on the packs page ("Movies", "Shows"...), so use the
              same word for packs that belong together.
            </li>
            <li>
              <strong>Existing pack:</strong> pick one to edit its details
              (title, emoji, description, topic) or to add/edit quizzes inside
              it. Pack IDs never change &mdash; only the display fields do.
            </li>
            <li>
              <strong>Save pack without a quiz</strong> creates an empty pack
              you can fill in later.
            </li>
          </ul>

          <h4>Quizzes</h4>
          <ul>
            <li>
              A quiz needs a title; description, emoji, and metadata rows are
              optional and shown to players on the setup screen.
            </li>
            <li>
              A quiz may have zero questions &mdash; save it empty and add
              questions later.
            </li>
            <li>
              The <strong>Danger zone</strong> (below metadata) deletes the
              selected quiz and all of its questions. Deleting a pack (in the
              pack section) deletes it and every quiz inside.
            </li>
          </ul>

          <h4>Questions (fact cards)</h4>
          <p>
            One card = one fact. Enable any combination of answer formats; each
            enabled format becomes a stored question, and players see only{" "}
            <strong>one</strong> of them per run (picked at random, or the
            hardest if you choose that mode).
          </p>
          <ul>
            <li>
              <strong>Multiple choice:</strong> options A&ndash;D+. "Select one"
              marks the single correct option; "Select all that apply" lets you
              mark several &mdash; players must pick exactly the right set.
            </li>
            <li>
              <strong>True/false:</strong> write a statement and mark it true or
              false &mdash; or use <strong>Derive from options</strong> to
              generate one statement per option from a template. Templates use{" "}
              <code>{"{answer}"}</code> where an option goes; a template with
              two <code>{"{answer}"}</code> placeholders (select-all mode only)
              generates a statement per ordered pair of options, true when both
              are correct ones.
            </li>
            <li>
              <strong>Fill in the blank:</strong> list accepted answers (case
              sensitivity optional).
            </li>
            <li>
              Each format has its own difficulty and points, so a fact can be
              worth more when asked the harder way.
            </li>
          </ul>

          <h4>Fact id &amp; related questions</h4>
          <p>
            The <strong>fact id</strong> links related questions so the same
            fact isn't shown twice in one run (e.g. two "who captained" MCs, or
            a fact asked in several formats). It's filled in automatically; only
            touch it to relate questions across different cards. The{" "}
            <strong>card id</strong> behind the scenes keeps the Add-content
            cards themselves separate &mdash; no need to manage it.
          </p>

          <h4>Filters players see</h4>
          <p>
            Question <strong>category</strong> (auto-capitalized, with
            suggestions from this quiz) plus difficulty feed the filter chips on
            the play setup screen. Pack topics filter the packs page. Use
            consistent wording so filters stay tidy.
          </p>
        </div>
      </div>
    </div>
  );
}
