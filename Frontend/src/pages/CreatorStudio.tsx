import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Clock,
  Compass,
  Film,
  Home,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Play,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MOCK_CLIPS } from '../mockData';
import './CreatorStudio.css';
import { ThemeSwitcher } from '../theme/ThemeSwitcher';
import { API_URL } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useSession } from '../lib/session-context';
import { parseYouTubeUrl } from '../lib/youtube';

interface SavedProject {
  id: string;
  title: string;
  channelTitle: string;
  thumbnail: string;
  clipsCount: number;
  topScore: number;
  language: string;
  createdAt: string;
}

const samples = [
  { clip: MOCK_CLIPS[0], title: 'Make your opening count', category: 'Creator tips', tone: 'mint' },
  { clip: MOCK_CLIPS[1], title: 'One idea. A new perspective.', category: 'Education', tone: 'violet' },
  { clip: MOCK_CLIPS[2], title: 'Give your story a voice', category: 'Storytelling', tone: 'amber' },
];

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return `${Math.floor(diffMin / 60)}h ago`;
}

export function CreatorStudio() {
  const navigate = useNavigate();
  const { user, token, logout } = useAuth();
  const { draftUrl, setDraftUrl, jobs, activities } = useSession();

  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      setProjects([]);
      return;
    }
    let cancelled = false;
    setProjectsLoading(true);
    fetch(`${API_URL}/api/v1/videos`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!cancelled && Array.isArray(body?.videos)) {
          setProjects(body.videos as SavedProject[]);
        }
      })
      .catch(() => {
        // ignore network errors during studio load
      })
      .finally(() => {
        if (!cancelled) setProjectsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, jobs.length]);

  async function handleDeleteProject(id: string) {
    if (!token) return;
    setProjects((prev) => prev.filter((p) => p.id !== id));
    await fetch(`${API_URL}/api/v1/videos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }

  function create(event: FormEvent) {
    event.preventDefault();
    const parsed = parseYouTubeUrl(draftUrl);
    if (!parsed) {
      setError('Paste a valid YouTube video link to continue.');
      return;
    }
    setDraftUrl(parsed.canonicalUrl);
    navigate(`/url?video=${encodeURIComponent(parsed.canonicalUrl)}`);
  }

  const displayName = user?.name || user?.email || 'Guest workspace';
  const avatarInitial = (displayName[0] || 'S').toUpperCase();
  const activeOrRecentJobs = jobs.slice(0, 4);

  return (
    <div className="creator-shell">
      <a className="creator-skip" href="#studio-content">Skip to workspace</a>
      <button
        className="creator-menu"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-expanded={menuOpen}
        aria-controls="creator-nav"
      >
        {menuOpen ? <X size={19} /> : <Menu size={19} />} Creator Studio
      </button>
      <aside className={`creator-sidebar ${menuOpen ? 'is-open' : ''}`} id="creator-nav">
        <Link to="/" className="creator-brand">
          <span className="creator-brand-mark"><Sparkles size={19} /></span>
          <span>SHORTIFY<small>CREATOR STUDIO</small></span>
        </Link>
        <div className="creator-workspace">
          <span className="creator-avatar">{avatarInitial}</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</div>
            <small>{user ? `${user.plan} plan · ${user.creditsUsed} video(s)` : 'Sign in to save projects'}</small>
          </div>
        </div>
        <p className="creator-nav-label">WORKSPACE</p>
        <nav aria-label="Creator Studio">
          <Link to="/studio" className="creator-nav-link active" aria-current="page" onClick={() => setMenuOpen(false)}>
            <Home size={18} /> Home
          </Link>
          <a href="#create" className="creator-nav-link" onClick={() => setMenuOpen(false)}>
            <Sparkles size={18} /> Create clips
          </a>
          {(activeOrRecentJobs.length > 0 || activities.length > 0) && (
            <a href="#session-activity" className="creator-nav-link" onClick={() => setMenuOpen(false)}>
              <Activity size={18} /> Current session ({activeOrRecentJobs.length})
            </a>
          )}
          {user && (
            <a href="#projects" className="creator-nav-link" onClick={() => setMenuOpen(false)}>
              <Film size={18} /> Saved projects ({projects.length})
            </a>
          )}
          <a href="#samples" className="creator-nav-link" onClick={() => setMenuOpen(false)}>
            <Play size={18} /> Sample projects
          </a>
        </nav>
        <div className="creator-sidebar-note">
          <Sparkles size={19} />
          <strong>A little inspiration.<br />A lot of possibility.</strong>
          <p>Start with a video. Find a moment worth sharing.</p>
        </div>
        <Link className="creator-back" to="/">← Back to Shortify</Link>
      </aside>
      <main className="creator-main" id="studio-content">
        <div className="creator-topline">
          <span>HOME / CREATOR STUDIO</span>
          <div className="theme-top-actions">
            <nav className="creator-view-switch" aria-label="Switch workspace view">
              <Link to="/"><Compass size={16} /> Landing</Link>
              <Link to="/studio" aria-current="page"><LayoutDashboard size={16} /> Creator Studio</Link>
            </nav>
            <ThemeSwitcher />
            {user ? (
              <button
                type="button"
                onClick={logout}
                className="theme-auth-link"
                style={{ background: 'none', border: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <LogOut size={13} /> Sign out
              </button>
            ) : (
              <Link to="/signin?redirect=%2Fstudio" className="theme-auth-link">Sign in</Link>
            )}
          </div>
        </div>
        <section className="creator-launch" id="create" aria-labelledby="creator-title">
          <div className="creator-watermark" aria-hidden="true">CREATE.</div>
          <p className="creator-eyebrow"><Sparkles size={14} /> LONG VIDEO. NEW POSSIBILITIES.</p>
          <h1 id="creator-title">Your next great clip<br />is <em>already in there.</em></h1>
          <p className="creator-intro">Give your long videos a new life. Find the moments worth sharing.</p>
          <form className="creator-input-card" onSubmit={create} noValidate>
            <label htmlFor="creator-url">Start with a YouTube video</label>
            <div className="creator-url-field">
              <Link2 size={19} aria-hidden="true" />
              <input
                id="creator-url"
                type="url"
                inputMode="url"
                value={draftUrl}
                onChange={(event) => {
                  setDraftUrl(event.target.value);
                  setError('');
                }}
                placeholder="Paste your YouTube video link"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'creator-error' : 'creator-hint'}
              />
            </div>
            {error && <p className="creator-error" id="creator-error" role="alert">{error}</p>}
            <div className="creator-input-meta">
              <span><Film size={14} /> YouTube supported</span>
              <span><Upload size={14} /> File upload <small>Coming later</small></span>
            </div>
            <button className="creator-button creator-button-primary" type="submit">
              <Sparkles size={17} /> Find my clips <ArrowRight size={18} />
            </button>
            <p id="creator-hint" className="creator-hint">
              {user ? 'Processed clips will be saved to your account history.' : 'Sign in to automatically save generated clips to your account.'}
            </p>
          </form>
          <Link className="creator-sample-link" to="/studio/demo">
            <Play size={13} /> Just exploring? Open the sample editor <ArrowRight size={14} />
          </Link>
        </section>

        <ol className="creator-workflow" aria-label="How it works">
          <li><span>01</span><div><strong>Bring your video</strong><p>Start with a YouTube link.</p></div></li>
          <li><span>02</span><div><strong>Find your moments</strong><p>Let AI surface potential highlights.</p></div></li>
          <li><span>03</span><div><strong>Make your pick</strong><p>Preview and download your clips.</p></div></li>
        </ol>

        {(activeOrRecentJobs.length > 0 || activities.length > 0) && (
          <section id="session-activity" className="creator-samples" style={{ marginBottom: 42 }} aria-labelledby="session-title">
            <div className="creator-section-heading">
              <div>
                <p className="creator-eyebrow">IN THIS SESSION</p>
                <h2 id="session-title">Continue Where You Left Off</h2>
              </div>
              <span className="creator-demo-badge">LIVE WORKSPACE</span>
            </div>
            <p className="creator-section-description">
              Navigating Back or Forward preserves your running jobs, completed results, and recent session activity.
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {activeOrRecentJobs.map((job) => {
                const targetHref = `/url?video=${encodeURIComponent(job.videoUrl)}&job=${encodeURIComponent(job.jobId)}`;
                const isRunning = job.status === 'QUEUED' || job.status === 'PROCESSING';
                return (
                  <Link
                    key={job.jobId}
                    to={targetHref}
                    className="p-4 rounded-2xl border border-app-border bg-app-surface hover:border-app-accent/60 transition-colors flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="inline-flex items-center gap-1.5 text-app-accent font-bold">
                        <Activity size={13} className={isRunning ? 'animate-pulse' : ''} />
                        {isRunning ? `${job.stage} · ${job.progress}%` : job.status}
                      </span>
                      <span className="text-app-subtle">{formatRelativeTime(job.updatedAt)}</span>
                    </div>
                    <div className="text-sm font-bold text-app-text truncate">
                      {job.title || job.videoUrl}
                    </div>
                    <div className="text-xs text-app-muted flex items-center justify-between gap-2">
                      <span className="truncate">{job.message}</span>
                      <span className="text-app-accent font-semibold shrink-0">
                        {job.status === 'DONE' ? 'Open clips →' : isRunning ? 'Watch live →' : 'Retry →'}
                      </span>
                    </div>
                  </Link>
                );
              })}

              {activities.length > 0 && (
                <div className="p-4 rounded-2xl border border-app-border bg-app-surface flex flex-col gap-2 lg:col-span-2">
                  <div className="text-xs font-mono text-app-subtle uppercase tracking-wider flex items-center gap-1.5">
                    <Clock size={13} className="text-app-accent" /> Recent Session Activity
                  </div>
                  <div className="divide-y divide-app-border">
                    {activities.slice(0, 5).map((act) => (
                      <Link
                        key={act.id}
                        to={act.route}
                        className="py-2 flex items-center justify-between gap-3 text-xs hover:text-app-accent transition-colors"
                      >
                        <div className="min-w-0">
                          <strong className="text-app-text mr-2">{act.title}</strong>
                          <span className="text-app-muted truncate">{act.detail}</span>
                        </div>
                        <span className="text-app-subtle font-mono shrink-0">
                          {formatRelativeTime(act.timestamp)}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {user && (
          <section id="projects" className="creator-samples" style={{ marginBottom: 42 }} aria-labelledby="projects-title">
            <div className="creator-section-heading">
              <div>
                <p className="creator-eyebrow">SAVED TO YOUR ACCOUNT</p>
                <h2 id="projects-title">Your Video Projects</h2>
              </div>
              <span className="creator-demo-badge">{projects.length} SAVED</span>
            </div>
            <p className="creator-section-description">
              Re-open any previously processed video to watch clips, inspect transcripts, or download MP4s.
            </p>
            {projectsLoading ? (
              <p className="creator-hint" style={{ textAlign: 'left' }}>Loading your saved projects…</p>
            ) : projects.length === 0 ? (
              <p className="creator-hint" style={{ textAlign: 'left' }}>
                No saved projects yet — paste a YouTube link above to generate your first batch of clips.
              </p>
            ) : (
              <div className="creator-sample-grid">
                {projects.map((p) => (
                  <div key={p.id} className="creator-sample-card mint" style={{ position: 'relative' }}>
                    {p.thumbnail && <img src={p.thumbnail} alt="" loading="lazy" />}
                    <div className="creator-sample-overlay" />
                    <span className="creator-sample-category">
                      {p.clipsCount} clips · Top {Math.round(p.topScore)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Delete ${p.title}`}
                      onClick={() => void handleDeleteProject(p.id)}
                      style={{
                        position: 'absolute',
                        top: 14,
                        right: 14,
                        zIndex: 2,
                        width: 30,
                        height: 30,
                        borderRadius: 8,
                        border: '1px solid #ffffff30',
                        background: '#0a100db3',
                        color: '#ffaaa1',
                        display: 'grid',
                        placeItems: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                    <Link
                      to={`/url?project=${encodeURIComponent(p.id)}`}
                      style={{ position: 'absolute', inset: 0, zIndex: 1 }}
                      aria-label={`Open ${p.title}`}
                    >
                      <span className="creator-sample-play"><Play size={19} fill="currentColor" /></span>
                      <div className="creator-sample-caption">
                        <h3>{p.title}</h3>
                        <div>
                          <span>{p.channelTitle} · {p.language.toUpperCase()}</span>
                          <span>Open <ArrowRight size={15} /></span>
                        </div>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <section id="samples" className="creator-samples" aria-labelledby="samples-title">
          <div className="creator-section-heading">
            <div>
              <p className="creator-eyebrow">A PLACE TO START</p>
              <h2 id="samples-title">Take the studio for a spin.</h2>
            </div>
            <span className="creator-demo-badge">SAMPLE PROJECTS</span>
          </div>
          <p className="creator-section-description">
            Explore the editor with example footage and caption styles. These are demos, not your generated clips.
          </p>
          <div className="creator-sample-grid">
            {samples.map(({ clip, title, category, tone }) => (
              <Link className={`creator-sample-card ${tone}`} to={`/studio/demo?clip=${clip.id}`} key={clip.id}>
                <img src={clip.thumbnailUrl} alt="" loading="lazy" />
                <div className="creator-sample-overlay" />
                <span className="creator-sample-category">{category}</span>
                <span className="creator-sample-play"><Play size={19} fill="currentColor" /></span>
                <div className="creator-sample-caption">
                  <h3>{title}</h3>
                  <div>
                    <span>Example footage · {clip.duration}</span>
                    <span>Explore <ArrowRight size={15} /></span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
