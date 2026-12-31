import { Building2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  parseCompanyDataset,
  processCompanyDataset,
  type CompanyStoryData,
} from "./data/filings";
import {
  buildJourney,
  buildSeries,
  findRevisions,
  findSharpestFall,
  formatPercent,
} from "./data/story";
import { EvidenceExplorer } from "./components/Evidence";
import { FinancialStory } from "./components/FinancialStory";
import { FollowTheClues } from "./components/FollowTheClues";
import { Journey } from "./components/Journey";
import { Opening } from "./components/Opening";
import { SideCases } from "./components/SideCases";
import { Takeaway } from "./components/Takeaway";
import "./App.css";

const SECTIONS = [
  ["glance", "Discover"],
  ["journey", "Journey"],
  ["financials", "Pattern"],
  ["attention", "Investigate"],
  ["takeaway", "Conclude"],
] as const;

/** Scroll to an element and move keyboard focus there. */
function goTo(id: string) {
  requestAnimationFrame(() => {
    const element = document.getElementById(id);
    if (!element) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
    element.focus({ preventScroll: true });
  });
}

function Story({ story }: { story: CompanyStoryData }) {
  const [selectedKeys, setSelectedKeys] = useState<readonly string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [context, setContext] = useState("");
  const [chartYear, setChartYear] = useState<string | null>(null);
  const [clueStep, setClueStep] = useState(0);
  const [canReturn, setCanReturn] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("glance");
  const returnPoint = useRef<{ y: number; element: Element | null } | null>(null);
  const progressRef = useRef<HTMLSpanElement | null>(null);

  const series = useMemo(() => buildSeries(story), [story]);
  const fall = useMemo(() => findSharpestFall(series), [series]);
  const journey = useMemo(() => buildJourney(story), [story]);
  const revisions = useMemo(() => findRevisions(story), [story]);

  useEffect(() => {
    const update = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = total > 0 ? Math.min(1, window.scrollY / total) : 0;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${ratio})`;
      let current: string = SECTIONS[0][0];
      for (const [id] of SECTIONS) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= 180) current = id;
      }
      setActiveSection(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const showEvidence = useCallback((keys: readonly string[], label: string) => {
    returnPoint.current = { y: window.scrollY, element: document.activeElement };
    setCanReturn(true);
    setSelectedKeys(keys);
    setShowAll(false);
    setContext(label);
    goTo("evidence");
  }, []);

  const goBack = () => {
    const point = returnPoint.current;
    if (!point) return;
    setCanReturn(false);
    window.scrollTo({ top: point.y, behavior: "auto" });
    if (point.element instanceof HTMLElement) point.element.focus({ preventScroll: true });
  };

  const showOnChart = (year: string) => {
    setChartYear(year);
    goTo("chart");
  };
  const investigate = () => goTo("attention");

  return (
    <>
      <a className="skip-link" href="#journey">Skip to the story</a>
      <div className="reading-progress" aria-hidden="true"><span ref={progressRef} /></div>
      <header className="navbar">
        <div className="brand"><Building2 size={20} />FileSure Stories</div>
        <button type="button" className="text-button" onClick={() => goTo("evidence")}>Evidence</button>
      </header>
      <nav className="section-navigation" aria-label="Story sections">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} aria-current={activeSection === id ? "location" : undefined}>
            {label}
          </a>
        ))}
      </nav>

      <main>
        <Opening story={story} series={series} fall={fall} onInvestigate={investigate} />
        <Journey
          entries={journey}
          unusualYear={fall?.unusual.financialYear ?? null}
          onEvidence={showEvidence}
          onChart={showOnChart}
          onInvestigate={investigate}
        />
        <FinancialStory
          series={series}
          fall={fall}
          revisions={revisions}
          selected={chartYear}
          onSelect={setChartYear}
          onEvidence={showEvidence}
          onInvestigate={investigate}
        />

        <section className="band band-deep" id="attention" aria-labelledby="attention-title">
          <div className="wrap">
            <header className="section-heading">
              <p className="eyebrow">Investigate · follow the clues</p>
              <h2 id="attention-title">
                {fall
                  ? `One year, a ${formatPercent(Math.abs(fall.revenueChange))} fall in reported revenue.`
                  : "Follow the clues."}
              </h2>
              <p>Work through the clues, open the filings, and decide what they can prove.</p>
            </header>
            {fall ? (
              <FollowTheClues
                fall={fall}
                series={series}
                step={clueStep}
                onStep={setClueStep}
                onEvidence={showEvidence}
                onChart={showOnChart}
                onTimeline={() => goTo("journey")}
              />
            ) : (
              <p>There are not enough consecutive accounts to investigate a change.</p>
            )}
            <SideCases story={story} onEvidence={showEvidence} />
            <EvidenceExplorer
              story={story}
              selectedKeys={selectedKeys}
              showAll={showAll}
              context={context}
              canReturn={canReturn}
              onShowAll={() => {
                setSelectedKeys([]);
                setShowAll(true);
              }}
              onReturn={goBack}
            />
          </div>
        </section>

        <Takeaway
          story={story}
          series={series}
          fall={fall}
          onEvidence={showEvidence}
          onInvestigate={investigate}
          onChart={showOnChart}
        />
      </main>

      <footer className="wrap">
        <span>FileSure Stories</span>
        <span>Facts from the supplied filing records. Calculations and open questions are labelled.</span>
      </footer>
    </>
  );
}

function App() {
  const [story, setStory] = useState<CompanyStoryData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/filings.json")
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((value) => {
        if (!cancelled) setStory(processCompanyDataset(parseCompanyDataset(value)));
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Unknown loading error");
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (error) {
    return (
      <main className="state-page" role="alert">
        <h1>Unable to load the company story</h1>
        <p>{error}</p>
        <button
          type="button"
          className="button-primary"
          onClick={() => {
            setError(null);
            setAttempt((value) => value + 1);
          }}
        >
          Try again
        </button>
      </main>
    );
  }
  if (!story) {
    return <main className="state-page" role="status">Loading company filing records…</main>;
  }
  if (story.filings.length === 0) {
    return <main className="state-page">The filings file contains no records.</main>;
  }
  return <Story story={story} />;
}

export default App;
