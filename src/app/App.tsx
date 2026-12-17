import {
  ArrowUp,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  CircleStop,
  ClipboardList,
  Command,
  Compass,
  Download,
  ExternalLink,
  Eye,
  FileCode,
  FileImage,
  FileText,
  FlaskConical,
  FolderOpen,
  Globe,
  History,
  Layers,
  Loader2,
  Mic,
  Monitor,
  MousePointer2,
  PanelRightClose,
  Plus,
  Radio,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Terminal,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { recipes } from '../../shared/recipes';
import type {
  Artifact,
  Bootstrap,
  Diagnostic,
  Frame,
  Paper,
  RunEvent,
  Settings,
} from '../../shared/types';
import { ApprovalCard } from '../components/ApprovalCard';
import { SessionHistory } from '../components/SessionHistory';
import { SettingsPanel } from '../components/Settings';
import { translator } from '../lib/i18n';
import { VoiceCapture } from '../lib/voice';
type Page = 'workspace' | 'library' | 'lab' | 'artifacts' | 'monitors' | 'settings';
const workflows = [
  {
    id: 'review',
    icon: BookOpen,
    title: 'literatureWorkflow',
    tag: 'DISCOVER',
    text: 'literatureWorkflowText',
    prompt:
      'Help me review literature in my research area. Ask me for the topic, scope and date range first. Then search real sources, compare methods and limitations, and prepare a cited research brief. Clearly label research ideas as hypotheses.',
  },
  {
    id: 'circuit',
    icon: SlidersHorizontal,
    title: 'circuitWorkflow',
    tag: 'ENGINEER',
    text: 'circuitWorkflowText',
    prompt:
      'Help me investigate a circuit. List the files in my workspace, identify netlists, KiCad designs and simulation logs, then propose a bounded analysis plan. Inspect input before running a supported recipe. Do not alter a design or parameter without showing current value, proposed change and rollback.',
  },
  {
    id: 'reproduce',
    icon: Terminal,
    title: 'reproduceWorkflow',
    tag: 'VALIDATE',
    text: 'reproduceWorkflowText',
    prompt:
      'Help me reproduce a computational result. Inspect my workspace and identify the environment, notebook or test files. Propose a small reproducible run and inspect its input before asking to execute a recipe. Preserve outputs separately and report failures honestly.',
  },
  {
    id: 'figure',
    icon: FileImage,
    title: 'figureWorkflow',
    tag: 'COMMUNICATE',
    text: 'figureWorkflowText',
    prompt:
      'Help me make a research figure from actual data in my workspace. Find CSV files, inspect their columns and units, ask about the intended comparison if unclear, then create an SVG plot with source provenance. Do not invent measurements.',
  },
] as const;
const markdown = (text: string) => (
  <ReactMarkdown
    remarkPlugins={[remarkGfm]}
    components={{
      a: ({ children, href }) => (
        <a href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      ),
    }}
  >
    {text}
  </ReactMarkdown>
);
const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const fileIcon = (p: string) =>
  /\.(png|jpg|webp|svg)$/i.test(p)
    ? FileImage
    : /\.(py|js|ts|cir|v|sv|ipynb)$/i.test(p)
      ? FileCode
      : FileText;
export function App() {
  const [data, setData] = useState<Bootstrap>();
  const [page, setPage] = useState<Page>('workspace');
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [showSessions, setShowSessions] = useState(false);
  const [frame, setFrame] = useState<Frame>();
  const [source, setSource] = useState<'browser' | 'desktop'>('browser');
  const [observing, setObserving] = useState(false);
  const [voiceState, setVoiceState] = useState('off');
  const [level, setLevel] = useState(0);
  const [capture, setCapture] = useState<VoiceCapture>();
  const [side, setSide] = useState(true);
  const [activity, setActivity] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSource, setSearchSource] = useState<'Crossref' | 'arXiv'>('Crossref');
  const [results, setResults] = useState<Paper[]>([]);
  const [fromYear, setFromYear] = useState('');
  const [toYear, setToYear] = useState('');
  const [searching, setSearching] = useState(false);
  const [libraryTab, setLibraryTab] = useState<'search' | 'saved'>('search');
  const [labCategory, setLabCategory] = useState('All');
  const [software, setSoftware] = useState<Diagnostic[]>([]);
  const [checkingSoftware, setCheckingSoftware] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState('');
  const [recipePath, setRecipePath] = useState('');
  const [preview, setPreview] = useState<{ file: Artifact; text: string }>();
  const [monitorPath, setMonitorPath] = useState('');
  const [monitorInstruction, setMonitorInstruction] = useState(
    'When a new result appears, summarize the change and recommend the next experiment. Do not change parameters without my review.',
  );
  const [monitorInterval, setMonitorInterval] = useState(30);
  const [bootError, setBootError] = useState('');
  const [monitorBusy, setMonitorBusy] = useState(false);
  const [artifactFilter, setArtifactFilter] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const current = useRef(data);
  const captureRef = useRef<VoiceCapture | undefined>(undefined);
  const voiceStateRef = useRef('off');
  const voiceToggleRef = useRef<(() => Promise<void>) | undefined>(undefined);
  current.current = data;
  const t = translator(data?.settings.locale || 'en');
  const checkSoftware = useCallback(async () => {
    setCheckingSoftware(true);
    try {
      setSoftware(await window.ra.softwareDiagnostics());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCheckingSoftware(false);
    }
  }, []);
  useEffect(() => {
    if (page === 'lab' && !software.length) void checkSoftware();
  }, [page, software.length, checkSoftware]);
  useEffect(() => {
    document.documentElement.lang = data?.settings.locale || 'en';
  }, [data?.settings.locale]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === ',') {
        event.preventDefault();
        setPage('settings');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const busy = data ? ['running', 'review'].includes(data.run.status) : false;
  const active = data?.settings.providers.find((p) => p.id === data.settings.activeProviderId);
  const configured = !!active && (active.kind.includes('cli') || !!active.model);
  const notify = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => setToast(''), 4500);
  }, []);
  const run = useCallback(async (text: string) => {
    if (!text.trim()) return;
    try {
      await window.ra.run(text.trim());
      setPrompt('');
      setSide(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    if (!window.ra) {
      setBootError(
        'Launch the desktop app with npm run dev. This page needs the isolated desktop bridge.',
      );
      return;
    }
    let alive = true;
    window.ra
      .bootstrap()
      .then((d) => {
        if (alive) setData(d);
      })
      .catch((e) => setBootError(e.message));
    const stop = window.ra.onEvent((e) => {
      if (!alive) return;
      if (e.type === 'settings') {
        setData((d) => (d ? { ...d, settings: e.settings } : d));
        return;
      }
      if (e.type === 'frame') {
        setFrame(e.frame);
        return;
      }
      if (e.type === 'frame-cleared') {
        setFrame(undefined);
        return;
      }
      if (e.type === 'emergency-stop') {
        void captureRef.current?.stop();
        speechSynthesis.cancel();
        return;
      }
      if (e.type === 'voice-toggle') {
        setSide(true);
        void voiceToggleRef.current?.();
        return;
      }
      setData((d) =>
        !d
          ? d
          : e.type === 'run'
            ? { ...d, run: e.run }
            : e.type === 'papers'
              ? { ...d, papers: e.papers }
              : e.type === 'artifacts'
                ? { ...d, artifacts: e.artifacts }
                : e.type === 'monitors'
                  ? { ...d, monitors: e.monitors }
                  : d,
      );
    });
    return () => {
      alive = false;
      stop();
    };
  }, []);
  useEffect(() => {
    const voice = new VoiceCapture(
      (text) => {
        speechSynthesis.cancel();
        const settings = current.current?.settings;
        if (/^(stop|cancel|停止|取消)[.!。！]?$/i.test(text)) {
          void captureRef.current?.stop();
          void window.ra.stop();
          return;
        }
        if (
          settings?.voice.autoSubmit &&
          !['running', 'review'].includes(current.current?.run.status || '')
        )
          void run(text);
        else setPrompt((p) => (p ? p + ' ' : '') + text);
      },
      (state) => {
        voiceStateRef.current = state;
        setVoiceState(state);
      },
      (l) => {
        setLevel(l);
        if (l > 0.2) speechSynthesis.cancel();
      },
      setError,
    );
    captureRef.current = voice;
    setCapture(voice);
    return () => {
      void voice.stop();
      speechSynthesis.cancel();
    };
  }, [run]);
  const spoken = useRef('');
  useEffect(() => {
    const event = data?.run.events.filter((e) => e.type === 'assistant').at(-1);
    if (event && event.id !== spoken.current) {
      spoken.current = event.id;
      if (data?.settings.voice.speak) {
        speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(event.text.slice(0, 1600));
        utterance.lang = /[\u3040-\u30ff]/.test(event.text)
          ? 'ja'
          : /[\u3400-\u9fff]/.test(event.text)
            ? 'zh-CN'
            : data.settings.locale;
        speechSynthesis.speak(utterance);
      }
    }
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [data?.run.events.at(-1)?.id]);
  async function choose() {
    try {
      const path = await window.ra.chooseWorkspace();
      if (path) {
        setData((d) => (d ? { ...d, settings: { ...d.settings, workspace: path } } : d));
        notify('Research workspace selected.');
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function observe() {
    setObserving(true);
    try {
      setFrame(await window.ra.observe(source));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setObserving(false);
    }
  }
  async function saveSettings(s: Settings) {
    await capture?.stop();
    const settings = await window.ra.saveSettings(s);
    const diagnostics = await window.ra.diagnostics();
    setData((d) => (d ? { ...d, settings, diagnostics } : d));
    notify('Settings saved.');
  }
  async function toggleVoice() {
    if (voiceStateRef.current !== 'off') {
      await capture?.stop();
      return;
    }
    if (!data) return;
    try {
      await capture?.start(data.settings.voice);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  voiceToggleRef.current = toggleVoice;
  async function search() {
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    try {
      setResults(
        await window.ra.search(searchQuery.trim(), searchSource, {
          fromYear: fromYear ? Number(fromYear) : undefined,
          toYear: toYear ? Number(toYear) : undefined,
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSearching(false);
    }
  }
  async function openPreview(file: Artifact) {
    try {
      const text = await window.ra.readArtifact(file.path);
      setPreview({ file, text });
    } catch {
      try {
        await window.ra.openArtifact(file.path);
      } catch (e) {
        setError((e as Error).message);
      }
    }
  }
  if (!data)
    return (
      <div className="boot">
        <img src="./brand/mark-original.png" alt="" />
        <h2>open-skydive-RA</h2>
        {bootError ? (
          <p role="alert">{bootError}</p>
        ) : (
          <>
            <Loader2 className="spin" />
            <p>Preparing your research space…</p>
          </>
        )}
      </div>
    );
  const nav = [
    { id: 'workspace', icon: Compass },
    { id: 'library', icon: BookOpen },
    { id: 'lab', icon: FlaskConical },
    { id: 'artifacts', icon: Layers },
    { id: 'monitors', icon: Radio },
  ] as const;
  const visibleEvents = data.run.events.filter(
    (e) =>
      e.type === 'user' ||
      e.type === 'assistant' ||
      e.type === 'error' ||
      (activity && e.type !== 'status'),
  );
  const mainContent = (
    <>
      {page === 'workspace' && (
        <>
          <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow">
                <span className="tiny-dot" /> RESEARCH, WITH A LITTLE LIFT
              </span>
              <h1>{t('heading')}</h1>
              <p>{t('subtitle')}</p>
              <div className="hero-actions">
                <button className="primary" onClick={choose}>
                  <FolderOpen size={16} />
                  {data.settings.workspace ? t('changeWorkspace') : t('choose')}
                </button>
                <button className="text-button" onClick={() => setPage('lab')}>
                  {t('exploreWorkflows')} <ArrowUpRight size={15} />
                </button>
              </div>
            </div>
            <div className="hero-art">
              <img src="./brand/hero.png" alt="Abstract paper wing orbiting a scientific instrument" />
            </div>
          </section>
          <section className="workflow-section">
            <div className="section-top">
              <div>
                <h2>{t('beginHeading')}</h2>
                <p className="muted">{t('beginText')}</p>
              </div>
              <span className="pill">ENGINEERING & BEYOND</span>
            </div>
            <div className="workflow-grid">
              {workflows.map((w) => (
                <button
                  className="workflow-card"
                  key={w.id}
                  onClick={() => {
                    setPrompt(w.prompt);
                    setSide(true);
                  }}
                >
                  <div className={'workflow-icon ' + w.id}>
                    <w.icon size={22} />
                  </div>
                  <span className="eyebrow">{w.tag}</span>
                  <h3>
                    {t(w.title)}
                    <ArrowUpRight size={16} />
                  </h3>
                  <p>{t(w.text)}</p>
                </button>
              ))}
            </div>
          </section>
          <section className="observation panel">
            <div className="section-top">
              <div className="observation-heading">
                <span className="rounded-icon">
                  <Eye size={18} />
                </span>
                <div>
                  <h2>{t('sharedView')}</h2>
                  <p className="muted">{t('sharedViewText')}</p>
                </div>
              </div>
              <button className="secondary compact" onClick={observe} disabled={observing}>
                {observing ? <Loader2 size={14} className="spin" /> : <Eye size={14} />} {t('observe')}
              </button>
            </div>
            <div className="observation-toolbar">
              <div className="segmented">
                <button
                  className={source === 'browser' ? 'selected' : ''}
                  onClick={() => setSource('browser')}
                >
                  <Globe size={14} />
                  {t('browser')}
                </button>
                <button
                  className={source === 'desktop' ? 'selected' : ''}
                  onClick={() => setSource('desktop')}
                >
                  <Monitor size={14} />
                  {t('desktop')}
                </button>
              </div>
              <span className="subtle">
                {source === 'browser' ? (
                  <>
                    <MousePointer2 size={12} /> Your cursor stays yours
                  </>
                ) : (
                  <>
                    <ShieldCheck size={12} />{' '}
                    {data.settings.observeDesktop ? 'Screen sharing enabled' : 'Screen sharing is off'}
                  </>
                )}
              </span>
            </div>
            {frame ? (
              <div className="frame">
                <img src={frame.dataUrl} alt={`${frame.source} observation`} />
                {frame.cursor && (
                  <MousePointer2
                    className="independent-cursor"
                    size={25}
                    style={{
                      left: `${(frame.cursor.x / frame.width) * 100}%`,
                      top: `${(frame.cursor.y / frame.height) * 100}%`,
                    }}
                  />
                )}
                <span className="frame-label">
                  {frame.source} · {frame.width} × {frame.height} · {time(frame.capturedAt)}
                </span>
              </div>
            ) : (
              <div className="observation-empty">
                <div className="viewfinder">
                  <span />
                  <Eye size={27} />
                </div>
                <h3>Your context, when you choose</h3>
                <p>
                  Open a page in the independent browser, or enable screen sharing
                  <br />
                  to work alongside desktop research software.
                </p>
                <span className="small-tag">No screen is being recorded</span>
              </div>
            )}
          </section>
          <div className="workspace-footer">
            <ShieldCheck size={14} />
            {t('privacy')}
            <span>·</span>
            <span>Every action leaves a trace.</span>
          </div>
        </>
      )}
      {page === 'settings' && (
        <SettingsPanel
          key={data.settings.activeProviderId + data.settings.locale}
          value={data.settings}
          diagnostics={data.diagnostics}
          platform={data.platform}
          onSave={saveSettings}
          onError={setError}
        />
      )}
      {page === 'library' && (
        <>
          <PageTitle
            eyebrow="EVIDENCE FIRST"
            title={t('library')}
            subtitle="Find reliable sources. Keep an auditable reading trail."
            action={
              <button
                className="secondary"
                disabled={!data.papers.length}
                onClick={async () => {
                  try {
                    notify('Exported ' + (await window.ra.exportPapers()));
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                <Download size={15} />
                {t('export')}
              </button>
            }
          />
          <div className="segmented inline">
            <button
              className={libraryTab === 'search' ? 'selected' : ''}
              onClick={() => setLibraryTab('search')}
            >
              {t('search')}
            </button>
            <button
              className={libraryTab === 'saved' ? 'selected' : ''}
              onClick={() => setLibraryTab('saved')}
            >
              {t('saved')} <span className="count">{data.papers.length}</span>
            </button>
          </div>
          {libraryTab === 'search' && (
            <div className="search-box">
              <Search size={20} />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('query')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void search();
                }}
              />
              <select
                value={searchSource}
                onChange={(e) => setSearchSource(e.target.value as 'Crossref' | 'arXiv')}
              >
                <option>Crossref</option>
                <option>arXiv</option>
              </select>
              <button className="primary" disabled={searching} onClick={search}>
                {searching ? <Loader2 size={16} className="spin" /> : t('search')}
              </button>
            </div>
          )}
          {libraryTab === 'search' && (
            <div className="literature-filters">
              <span>Publication years</span>
              <input
                type="number"
                min={1800}
                max={2100}
                value={fromYear}
                onChange={(e) => setFromYear(e.target.value)}
                placeholder="From"
                aria-label="From year"
              />
              <span>—</span>
              <input
                type="number"
                min={1800}
                max={2100}
                value={toYear}
                onChange={(e) => setToYear(e.target.value)}
                placeholder="To"
                aria-label="To year"
              />
              <small>Crossref: publication date · arXiv: submission date</small>
            </div>
          )}
          <div className="paper-list">
            {(libraryTab === 'search' ? results : data.papers).length === 0 ? (
              <Empty
                icon={BookOpen}
                title={
                  libraryTab === 'search'
                    ? 'Follow a question to its sources'
                    : 'Build your reading collection'
                }
                text={
                  libraryTab === 'search'
                    ? 'Search live Crossref and arXiv metadata. No model is required.'
                    : 'Save papers from search results or ask your assistant for a literature review.'
                }
              />
            ) : (
              <>
                {(libraryTab === 'search' ? results : data.papers).map((p) => (
                  <article className="paper-card panel" key={p.id}>
                    <div className="paper-symbol">
                      <FileText size={22} />
                    </div>
                    <div className="paper-main">
                      <div className="paper-meta">
                        <span className="pill">{p.source}</span>
                        <span>{p.year || 'Year unavailable'}</span>
                        {p.publicationType && <span>{p.publicationType.replaceAll('-', ' ')}</span>}
                        {p.doi && <span className="doi">{p.doi}</span>}
                      </div>
                      <h3>
                        <a href={p.url} target="_blank" rel="noreferrer">
                          {p.title} <ExternalLink size={13} />
                        </a>
                      </h3>
                      <p className="authors">
                        {p.authors.slice(0, 6).join(', ')}
                        {p.authors.length > 6 ? ' et al.' : ''}
                      </p>
                      {p.venue && (
                        <p className="paper-venue">
                          {p.venue}
                          {p.volume ? ` · ${p.volume}` : ''}
                          {p.issue ? `(${p.issue})` : ''}
                          {p.pages ? ` · ${p.pages}` : ''}
                        </p>
                      )}
                      {p.pdfUrl && (
                        <a className="text-button" href={p.pdfUrl} target="_blank" rel="noreferrer">
                          PDF source <ExternalLink size={12} />
                        </a>
                      )}
                      {p.abstract && (
                        <details>
                          <summary>Abstract</summary>
                          <p>{p.abstract}</p>
                        </details>
                      )}
                    </div>
                    <button
                      className="icon-button"
                      aria-label={data.papers.some((s) => s.id === p.id) ? 'Remove paper' : 'Save paper'}
                      onClick={async () => {
                        try {
                          if (data.papers.some((s) => s.id === p.id)) await window.ra.removePaper(p.id);
                          else await window.ra.savePaper(p);
                        } catch (e) {
                          setError((e as Error).message);
                        }
                      }}
                    >
                      {data.papers.some((s) => s.id === p.id) ? (
                        <CheckCheck size={19} />
                      ) : (
                        <Plus size={19} />
                      )}
                    </button>
                  </article>
                ))}
                <p className="fine-print">
                  Metadata is retrieved from the named source. Check claims, publication status, and full
                  text before citing.
                </p>
              </>
            )}
          </div>
        </>
      )}
      {page === 'lab' && (
        <>
          <PageTitle
            eyebrow="ENGINEERING WORKBENCH"
            title={t('lab')}
            subtitle="Small, reproducible steps. Real tools, retained results."
          />
          <section className="panel software-check">
            <div className="section-top">
              <div>
                <h2>Software readiness</h2>
                <p className="muted">External engineering programs are installed separately.</p>
              </div>
              <button
                className="secondary compact"
                onClick={() => void checkSoftware()}
                disabled={checkingSoftware}
              >
                {checkingSoftware ? <Loader2 size={14} className="spin" /> : <Check size={14} />} Check
                availability
              </button>
            </div>
            <div className="software-status-list">
              {software.map((item) => (
                <div key={item.name} title={item.detail} className="software-status">
                  <span className={'status-dot ' + (item.status === 'ok' ? 'ok' : 'warning')} />
                  <strong>{item.name === 'python' ? 'pytest / Python' : item.name}</strong>
                  <small>{item.status === 'ok' ? item.detail : 'Not ready · hover for details'}</small>
                </div>
              ))}
              {!software.length && (
                <small className="muted">
                  {checkingSoftware
                    ? 'Checking installed tools…'
                    : 'Check the tools available in this app session.'}
                </small>
              )}
            </div>
          </section>
          <div className="segmented inline">
            {['All', 'Circuits', 'Computing'].map((c) => (
              <button
                key={c}
                onClick={() => setLabCategory(c)}
                className={labCategory === c ? 'selected' : ''}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="recipe-grid">
            {recipes
              .filter((r) => labCategory === 'All' || r.category === labCategory)
              .map((r) => (
                <article key={r.id} className="panel recipe-card">
                  <div className="section-top">
                    <span className="rounded-icon">
                      {r.category === 'Circuits' ? (
                        <SlidersHorizontal size={20} />
                      ) : (
                        <Terminal size={20} />
                      )}
                    </span>
                    <span className="pill">{r.category}</span>
                  </div>
                  <h3>{r.name}</h3>
                  <p>{r.description}</p>
                  <div className="recipe-bottom">
                    <code>{r.software}</code>
                    <button
                      className="text-button"
                      onClick={() => {
                        setSelectedRecipe(r.id);
                        setRecipePath('');
                      }}
                    >
                      Set up <ArrowUpRight size={14} />
                    </button>
                  </div>
                </article>
              ))}
          </div>
          <div className="notice">
            <FlaskConical size={20} />
            <div>
              <strong>Built around your engineering tools</strong>
              <p>
                KiCad, ngspice, Jupyter, pytest and Icarus Verilog have structured recipes. Other
                tools—including LTspice, MATLAB, COMSOL, Cadence and lab dashboards—can be inspected
                through shared-screen assistance. Dedicated automation for them is not included yet.
              </p>
            </div>
          </div>
          {selectedRecipe && (
            <div className="modal-backdrop">
              <div className="modal">
                <button
                  className="modal-close icon-button"
                  onClick={() => setSelectedRecipe('')}
                  aria-label="Close recipe"
                >
                  <X size={18} />
                </button>
                <span className="eyebrow">REPRODUCIBLE RECIPE</span>
                <h2>{recipes.find((r) => r.id === selectedRecipe)?.name}</h2>
                <p>
                  Choose a file inside your workspace. The assistant will inspect it and show the
                  proposed run for approval.
                </p>
                <label className="field">
                  <span>Workspace file</span>
                  <input
                    list="workspace-files"
                    value={recipePath}
                    onChange={(e) => setRecipePath(e.target.value)}
                    placeholder="e.g. circuits/filter.cir"
                  />
                  <datalist id="workspace-files">
                    {data.artifacts.map((a) => (
                      <option key={a.path}>{a.path}</option>
                    ))}
                  </datalist>
                </label>
                <div className="notice small">
                  Code, notebooks and SPICE control blocks can execute instructions. Review their
                  contents before approving a run.
                </div>
                <button
                  className="primary"
                  disabled={!recipePath}
                  onClick={() => {
                    setPrompt(
                      `Inspect the workspace file ${JSON.stringify(recipePath)} and summarize what it does. Then propose the research recipe ${selectedRecipe} for it, keeping output separate and recording provenance. After the run, inspect the result and report any failure.`,
                    );
                    setSelectedRecipe('');
                    setSide(true);
                  }}
                >
                  Prepare with assistant <ArrowUpRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {page === 'artifacts' && (
        <>
          <PageTitle
            eyebrow="A TRACE OF YOUR WORK"
            title={t('artifacts')}
            subtitle="Recent files: up to 500 from three folder levels. Ask the assistant to browse deeper folders."
            action={
              <button
                className="secondary"
                onClick={async () => {
                  try {
                    await window.ra.artifacts();
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                <FolderOpen size={15} />
                {t('refresh')}
              </button>
            }
          />
          <div className="search-box">
            <Search size={18} />
            <input
              value={artifactFilter}
              onChange={(e) => setArtifactFilter(e.target.value)}
              placeholder="Filter files…"
            />
          </div>
          {!data.artifacts.length ? (
            <Empty
              icon={Layers}
              title="Results will find a home here"
              text="Choose a research folder, then create a brief, plot, simulation run or notebook output."
            />
          ) : (
            <div className="panel artifact-table">
              <div className="artifact-row header">
                <span>FILE</span>
                <span>SIZE</span>
                <span>MODIFIED</span>
                <span />
              </div>
              {data.artifacts
                .filter((a) => a.path.toLowerCase().includes(artifactFilter.toLowerCase()))
                .map((a) => {
                  const Icon = fileIcon(a.path);
                  return (
                    <button className="artifact-row" key={a.path} onClick={() => void openPreview(a)}>
                      <span>
                        <Icon size={18} />
                        <div>
                          {a.name}
                          <small>{a.path}</small>
                        </div>
                      </span>
                      <span>{a.size < 1024 ? a.size + ' B' : (a.size / 1024).toFixed(1) + ' KB'}</span>
                      <span>{new Date(a.modified).toLocaleDateString()}</span>
                      <ChevronRight size={16} />
                    </button>
                  );
                })}
            </div>
          )}
        </>
      )}
      {page === 'monitors' && (
        <>
          <PageTitle
            eyebrow="STAY WITH THE EXPERIMENT"
            title={t('monitors')}
            subtitle="Follow changing logs and screens. Surface the next useful step."
          />
          <section className="panel settings-form wide">
            <h2>Create a research monitor</h2>
            <p className="muted">
              Runs while the app stays open. Changes can start an assistant task when it is idle; actions
              follow your selected review mode. Recipes and external engines always require approval.
            </p>
            <label className="field">
              <span>Source</span>
              <input
                list="monitor-sources"
                value={monitorPath}
                onChange={(e) => setMonitorPath(e.target.value)}
                placeholder="e.g. runs/training.log or desktop:"
              />
              <datalist id="monitor-sources">
                <option value="desktop:" />
                {data.artifacts.map((a) => (
                  <option key={a.path} value={a.path} />
                ))}
              </datalist>
              <small>
                Use a workspace text/log file, or desktop: for the shared primary monitor. Desktop
                monitoring requires screen sharing.
              </small>
            </label>
            <label className="field">
              <span>What should the assistant look for?</span>
              <textarea
                rows={3}
                value={monitorInstruction}
                onChange={(e) => setMonitorInstruction(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Check interval · seconds</span>
              <input
                type="number"
                value={monitorInterval}
                min={10}
                max={3600}
                onChange={(e) => setMonitorInterval(Number(e.target.value))}
              />
            </label>
            <button
              className="primary"
              disabled={!monitorPath || !monitorInstruction || monitorBusy}
              onClick={async () => {
                setMonitorBusy(true);
                try {
                  await window.ra.watch(monitorPath, monitorInstruction, monitorInterval);
                  notify('Monitor started.');
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setMonitorBusy(false);
                }
              }}
            >
              {monitorBusy ? <Loader2 className="spin" size={16} /> : <Radio size={16} />} Start
              monitoring
            </button>
          </section>
          <div className="monitor-list">
            {data.monitors.map((m) => (
              <article className="panel monitor-card" key={m.id}>
                <div className="section-top">
                  <div className="inline-row">
                    <span className={`status-dot ${m.active ? 'ok' : 'warning'}`} />
                    <strong>{m.path}</strong>
                  </div>
                  <button
                    className="icon-button"
                    aria-label="Stop monitor"
                    onClick={() => void window.ra.unwatch(m.id)}
                  >
                    <CircleStop size={18} />
                  </button>
                </div>
                <p>{m.instruction}</p>
                <small>
                  Every {m.interval}s ·{' '}
                  {m.lastChanged ? 'Changed at ' + time(m.lastChanged) : 'Waiting for a change'}
                </small>
                {m.lastText && <pre>{m.lastText}</pre>}
              </article>
            ))}
          </div>
        </>
      )}
    </>
  );
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <img src="./brand/mark-original.png" alt="" />
          </div>
          <div>
            <strong>
              open-skydive<span>-RA</span>
            </strong>
            <small>RESEARCH, TOGETHER</small>
          </div>
        </div>
        <button className="workspace-switch" onClick={choose}>
          <div className="workspace-avatar">
            <FlaskConical size={18} />
          </div>
          <span>
            <strong>
              {data.settings.workspace
                ? data.settings.workspace.split(/[\\/]/).filter(Boolean).at(-1)
                : t('personalWorkspace')}
            </strong>
            <small>{data.settings.workspace ? t('localFolder') : t('chooseFolder')}</small>
          </span>
          <ChevronsUpDown size={14} />
        </button>
        <span className="nav-label">{t('yourResearch')}</span>
        <nav>
          {nav.map((n) => (
            <button key={n.id} className={page === n.id ? 'active' : ''} onClick={() => setPage(n.id)}>
              <n.icon size={18} />
              <span>{t(n.id)}</span>
              {n.id === 'library' && !!data.papers.length && (
                <span className="nav-count">{data.papers.length}</span>
              )}
              {n.id === 'monitors' && !!data.monitors.length && <span className="tiny-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-card">
            <span className="shield-icon">
              <ShieldCheck size={19} />
            </span>
            <strong>Built for your research.</strong>
            <p>
              Local files. Flexible models.
              <br />A clear record of every step.
            </p>
          </div>
          <button
            className={'settings-nav ' + (page === 'settings' ? 'active' : '')}
            onClick={() => setPage('settings')}
          >
            <SettingsIcon size={18} />
            {t('settings')}
            <span>⌘ ,</span>
          </button>
          <div className="version">
            <span className="tiny-dot" /> open-skydive-RA <span>v{data.version}</span>
          </div>
        </div>
      </aside>
      <div className="content-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>{t('personalResearch')}</span>
            <ChevronRight size={13} />
            <strong>{t(page)}</strong>
          </div>
          <div className="topbar-actions">
            {voiceState !== 'off' && (
              <button
                className="voice-global-status"
                onClick={() => void toggleVoice()}
                aria-label="Stop microphone"
              >
                <Mic size={14} />
                {voiceState === 'transcribing'
                  ? 'Transcribing'
                  : voiceState === 'starting'
                    ? 'Starting microphone'
                    : t('listening')}
              </button>
            )}
            <span className="connection-badge">
              <span className={'status-dot ' + (configured ? 'ok' : 'warning')} />
              {configured ? active?.name : t('notConnected')}
            </span>
            <button
              className="icon-button"
              title="Toggle assistant panel"
              aria-label="Toggle assistant panel"
              onClick={() => setSide((v) => !v)}
            >
              <PanelRightClose size={18} />
            </button>
          </div>
        </header>
        <div className="body-columns">
          <main className="main-content">{mainContent}</main>
          {side && (
            <aside className="assistant-panel">
              <header className="assistant-header">
                <div>
                  <span className="assistant-symbol">
                    <Sparkles size={18} />
                  </span>
                  <div>
                    <h2>{t('assistant')}</h2>
                    <span>
                      {busy
                        ? 'Working through your instruction'
                        : voiceState === 'listening'
                          ? t('listening')
                          : t('ready')}
                    </span>
                  </div>
                </div>
                <button
                  className="icon-button"
                  title={t('newSession')}
                  aria-label={t('newSession')}
                  disabled={busy}
                  onClick={async () => {
                    try {
                      await window.ra.newSession();
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  <Plus size={19} />
                </button>
              </header>
              <div className="conversation">
                {!visibleEvents.length ? (
                  <div className="assistant-welcome">
                    <div className="welcome-mark">
                      <img src="./brand/mark-original.png" alt="" />
                    </div>
                    <h3>{t('assistantWelcome')}</h3>
                    <p>{t('help')}</p>
                    <div className="starter-chips">
                      {[t('starterLiterature'), t('starterLogs'), t('starterAblation')].map((s) => (
                        <button key={s} onClick={() => setPrompt(s)}>
                          {s}
                          <ArrowUpRight size={13} />
                        </button>
                      ))}
                    </div>
                    <div className="connect-hint">
                      <PlugIcon />
                      <span>{configured ? t('modelReadyHint') : t('connectHint')}</span>
                      {!configured && (
                        <button onClick={() => setPage('settings')}>
                          {t('setUp')} <ChevronRight size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  visibleEvents.map((e) => <Message key={e.id} event={e} />)
                )}
                {busy && !data.run.pending && (
                  <div className="working-indicator">
                    <Loader2 size={14} className="spin" />
                    {data.run.events.filter((e) => e.type === 'status').at(-1)?.text || 'Working…'}
                  </div>
                )}
                {data.run.pending && (
                  <ApprovalCard
                    key={data.run.pending.id}
                    pending={data.run.pending}
                    locale={data.settings.locale}
                    onError={setError}
                  />
                )}
                <div ref={end} />
              </div>
              <div className="composer-area">
                {voiceState !== 'off' && (
                  <div className="voice-status">
                    <span className="voice-dot" />
                    <span>
                      {voiceState === 'transcribing'
                        ? 'Transcribing your phrase…'
                        : voiceState === 'starting'
                          ? 'Starting your microphone…'
                          : 'Listening · speak a research instruction'}
                    </span>
                    <div className="audio-meter">
                      {Array.from({ length: 9 }, (_, i) => (
                        <i
                          key={i}
                          style={{ height: 4 + Math.max(0, level * 26 - Math.abs(i - 4) * 2) }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                <div className={'composer ' + (voiceState !== 'off' ? 'voice-active' : '')}>
                  <textarea
                    aria-label="Research instruction"
                    placeholder={t('ask')}
                    value={prompt}
                    rows={3}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        if (!busy) void run(prompt);
                      }
                    }}
                  />
                  <div className="composer-tools">
                    <div className="inline-row">
                      <button
                        id="voice-toggle"
                        data-active={voiceState !== 'off'}
                        className={'icon-button ' + (voiceState !== 'off' ? 'mic-on' : '')}
                        title="Toggle microphone · Ctrl/⌘ Shift Space"
                        aria-label="Toggle microphone"
                        onClick={() => void toggleVoice()}
                      >
                        {voiceState === 'off' ? <Mic size={18} /> : <AudioLines size={18} />}
                      </button>
                      <span className="composer-model">{active?.name || 'Choose a model'}</span>
                    </div>
                    {busy ? (
                      <button
                        className="send-button stop"
                        title="Stop task"
                        aria-label="Stop task"
                        onClick={() => {
                          speechSynthesis.cancel();
                          void window.ra.stop();
                        }}
                      >
                        <Square size={15} fill="currentColor" />
                      </button>
                    ) : (
                      <button
                        className="send-button"
                        title={t('send')}
                        aria-label={t('send')}
                        disabled={!prompt.trim()}
                        onClick={() => void run(prompt)}
                      >
                        <ArrowUp size={18} />
                      </button>
                    )}
                  </div>
                </div>
                <div className="composer-footer">
                  <button
                    title={t('sessionHistory')}
                    aria-label={t('sessionHistory')}
                    disabled={busy}
                    onClick={() => setShowSessions(true)}
                  >
                    <History size={13} />
                  </button>
                  <button onClick={() => setActivity((v) => !v)}>
                    <ClipboardList size={12} />
                    {activity ? 'Hide tool details' : 'Show tool details'}
                  </button>
                  <button
                    title={t('exportSession')}
                    onClick={async () => {
                      try {
                        notify('Exported ' + (await window.ra.exportSession()));
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    <Download size={12} />
                  </button>
                  <span>Enter to send</span>
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>
      {error && (
        <div className="error-banner" role="alert">
          <div>
            <strong>Something needs attention</strong>
            <p>{error.replace(/^Error invoking remote method '[^']+': Error: /, '')}</p>
          </div>
          <button className="icon-button" aria-label="Dismiss error" onClick={() => setError('')}>
            <X size={18} />
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
        </div>
      )}
      {showSessions && data && (
        <SessionHistory
          locale={data.settings.locale}
          workspace={data.settings.workspace}
          onClose={() => setShowSessions(false)}
          onError={setError}
        />
      )}
      {preview && (
        <div className="modal-backdrop">
          <div className="modal file-preview">
            <div className="section-top">
              <div>
                <span className="eyebrow">WORKSPACE ARTIFACT</span>
                <h2>{preview.file.name}</h2>
              </div>
              <button
                className="icon-button"
                aria-label="Close preview"
                onClick={() => setPreview(undefined)}
              >
                <X size={20} />
              </button>
            </div>
            {preview.file.path.endsWith('.md') ? (
              <div className="markdown-preview">{markdown(preview.text)}</div>
            ) : preview.file.path.endsWith('.svg') ? (
              <img
                alt={preview.file.name}
                src={'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(preview.text)))}
              />
            ) : (
              <pre>{preview.text}</pre>
            )}
            <button
              className="secondary"
              onClick={() =>
                void window.ra.openArtifact(preview.file.path).catch((e) => setError(e.message))
              }
            >
              Open with system app <ExternalLink size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
function PlugIcon() {
  return <Command size={16} />;
}
function PageTitle({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
function Empty({ icon: Icon, title, text }: { icon: typeof BookOpen; title: string; text: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon size={28} />
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}
function Message({ event: e }: { event: RunEvent }) {
  if (e.type === 'user')
    return (
      <div className="user-message">
        <span>
          You <time>{time(e.at)}</time>
        </span>
        <p>{e.text}</p>
      </div>
    );
  if (e.type === 'assistant')
    return (
      <div className="assistant-message">
        <span className="message-label">
          <Sparkles size={13} /> open-skydive-RA <time>{time(e.at)}</time>
        </span>
        <div className="markdown">{markdown(e.text)}</div>
      </div>
    );
  if (e.type === 'error') return <div className="inline-error">{e.text}</div>;
  return (
    <details className="tool-message">
      <summary>
        <Check size={13} />
        {e.action?.tool.replaceAll('_', ' ') || e.type}
        <ChevronDown size={12} />
      </summary>
      <pre>{e.text}</pre>
    </details>
  );
}
