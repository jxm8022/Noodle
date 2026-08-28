import { lazy, Suspense, useEffect, useState } from "react";
import { subscribeManifest, loadQuiz } from "./lib/loadTrivia.js";
import { scoreQuiz } from "./lib/scoring.js";
import { slotCount } from "./lib/session.js";

const ALL_FILTERS = {}; // empty filter = no restriction
import PackList from "./components/PackList.jsx";
import QuizList from "./components/QuizList.jsx";
import QuizSetup from "./components/QuizSetup.jsx";
import QuestionCard from "./components/QuestionCard.jsx";
import Results from "./components/Results.jsx";

// The Editor (and everything only it needs: Firebase Auth, the admin panel,
// the authoring UI) is code-split so players never download it.
const Editor = lazy(() => import("./components/Editor.jsx"));

function routeFromHash() {
  return typeof window !== "undefined" && window.location.hash.includes("editor")
    ? "editor"
    : "play";
}

// Screen state machine: packs -> quizzes -> setup -> play -> result.
export default function App() {
  const [manifest, setManifest] = useState(null);
  const [error, setError] = useState(null);

  const [pack, setPack] = useState(null);
  const [quiz, setQuiz] = useState(null); // full loaded quiz (for the setup screen)
  const [session, setSession] = useState(null); // filtered quiz actually being played
  const [loading, setLoading] = useState(false);

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [answeredCurrent, setAnsweredCurrent] = useState(false);
  const [finished, setFinished] = useState(false);
  const [route, setRoute] = useState(routeFromHash);

  // Live manifest: renders instantly from Firestore's local cache, then
  // updates automatically as packs/quizzes change (e.g. added or deleted in
  // the Editor, or by another admin). No manual refresh needed anywhere.
  //
  // Safari can silently drop Firestore's websocket after the tab has been
  // backgrounded, leaving the live listener quiet without raising an error
  // (writes still work, so edits persist but the page stops hearing about
  // them). To self-heal, the subscription is rebuilt whenever the tab
  // becomes visible again — the new listener re-fires from cache instantly,
  // then confirms against the server, so staleness can't survive a refocus.
  useEffect(() => {
    let unsub = subscribeManifest(setManifest, (e) => setError(e.message));
    const resync = () => {
      unsub();
      unsub = subscribeManifest(setManifest, (e) => setError(e.message));
    };
    const onVisible = () => {
      if (!document.hidden) resync();
    };
    window.addEventListener("focus", resync);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", resync);
      document.removeEventListener("visibilitychange", onVisible);
      unsub();
    };
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  async function selectQuiz(entry) {
    try {
      setLoading(true);
      const data = await loadQuiz(entry.file);
      setQuiz(data);
      setSession(null);
      setFinished(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  // Build one combined quiz from every quiz in a pack, then reuse the same
  // setup screen (type/difficulty filters) as an individual quiz.
  async function selectWholePack(p) {
    try {
      setLoading(true);
      const datas = await Promise.all(p.quizzes.map((e) => loadQuiz(e.file)));
      const questions = datas.flatMap((d) => d.questions);
      // The Questions figure must match what a run actually asks: one variant
      // per fact, not the raw count of stored question variants (a fact can
      // have several true/false derivations but only one gets served).
      const runQuestions = slotCount(questions, ALL_FILTERS);
      setQuiz({
        id: `${p.id}-all`,
        packId: p.id,
        title: `${p.title} (Whole Pack)`,
        metadata: { Quizzes: datas.length, Questions: runQuestions },
        questions,
      });
      setSession(null);
      setFinished(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  // Begin play with the (possibly filtered) subset chosen on the setup screen.
  function startSession(questions) {
    setSession({ ...quiz, questions });
    setIndex(0);
    setAnswers({});
    setAnsweredCurrent(false);
    setFinished(false);
  }

  function handleAnswered(answer) {
    const q = session.questions[index];
    setAnswers((prev) => ({ ...prev, [q.id]: answer }));
    setAnsweredCurrent(true);
  }

  function next() {
    if (index + 1 >= session.questions.length) {
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
      setAnsweredCurrent(false);
    }
  }

  function replay() {
    setIndex(0);
    setAnswers({});
    setAnsweredCurrent(false);
    setFinished(false);
  }

  function backToSetup() {
    setSession(null);
    setFinished(false);
  }

  function backToQuizzes() {
    setQuiz(null);
    setSession(null);
    setFinished(false);
  }

  function backToPacks() {
    setPack(null);
    setQuiz(null);
    setSession(null);
    setFinished(false);
  }

  // Clicking the logo: go to the play route and reset all quiz state.
  function goHome() {
    if (window.location.hash.includes("editor")) {
      window.location.hash = "#play";
    }
    backToPacks();
  }

  // The Play nav link always starts fresh at the packs page, even mid-quiz.
  function goPlay() {
    backToPacks();
    if (window.location.hash.includes("editor")) {
      window.location.hash = "#play";
    }
  }

  // Leave a quiz mid-way. Confirm only when progress would be lost.
  function exitQuiz() {
    const inProgress = index > 0 || answeredCurrent;
    if (inProgress && !window.confirm("Exit this quiz? Your progress will be lost.")) {
      return;
    }
    backToSetup();
  }

  const showCatalog = !error && manifest && !quiz && !loading;
  const logoUrl = `${import.meta.env.BASE_URL}logo.png`;

  return (
    <div className="app">
      <header className="brand">
        <h1>
          <button type="button" className="logo" onClick={goHome} aria-label="Noodle home">
            <img src={logoUrl} alt="Noodle" className="logo-img" />
          </button>
        </h1>
        <p>Use your noodle.</p>
        <nav className="nav">
          <a href="#play" className={route === "play" ? "active" : ""} onClick={goPlay}>
            Play
          </a>
          <a href="#editor" className={route === "editor" ? "active" : ""}>
            Add content
          </a>
        </nav>
      </header>

      {route === "editor" ? (
        <Suspense fallback={<div className="status">Loading editor...</div>}>
          <Editor />
        </Suspense>
      ) : (
        <>
      {error && <div className="status error">Couldn&apos;t load data: {error}</div>}

      {!error && (!manifest || loading) && (
        <div className="status">Loading quizzes...</div>
      )}

      {showCatalog && !pack && (
        <PackList manifest={manifest} onSelect={setPack} />
      )}

      {showCatalog && pack && (
        <QuizList
          pack={pack}
          onSelect={selectQuiz}
          onSelectWhole={() => selectWholePack(pack)}
          onBack={backToPacks}
        />
      )}

      {!error && quiz && !session && (
        <QuizSetup quiz={quiz} onStart={startSession} onBack={backToQuizzes} />
      )}

      {!error && session && !finished && (
        <>
          <div className="progress-row">
            <button className="btn ghost" onClick={exitQuiz}>
              &times; Exit
            </button>
            <span>
              Question {index + 1} of {session.questions.length}
            </span>
          </div>
          <div className="bar">
            <span style={{ width: `${(index / session.questions.length) * 100}%` }} />
          </div>

          <QuestionCard
            key={session.questions[index].id}
            question={session.questions[index]}
            onAnswered={handleAnswered}
          />

          {answeredCurrent && (
            <div className="actions" style={{ justifyContent: "flex-end" }}>
              <button className="btn primary" onClick={next}>
                {index + 1 >= session.questions.length ? "See results" : "Next"}
              </button>
            </div>
          )}
        </>
      )}

      {!error && session && finished && (
        <Results
          quiz={session}
          score={scoreQuiz(session, answers)}
          onReplay={replay}
          onHome={backToSetup}
        />
      )}
        </>
      )}
    </div>
  );
}
