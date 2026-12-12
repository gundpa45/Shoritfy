import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Check,
  Clock,
  Compass,
  Copy,
  CreditCard,
  Film,
  Home,
  KeyRound,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Play,
  ShieldCheck,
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

interface BillingOrder {
  id: string;
  plan: string;
  amountCents: number;
  currency: string;
  provider: string;
  status: string;
  licenseKey: string | null;
  paidAt: string | null;
  createdAt: string;
}

interface CreatorStudioProps {
  onOpenPricing?: (planName?: string, price?: string) => void;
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

export function CreatorStudio({ onOpenPricing }: CreatorStudioProps) {
  const navigate = useNavigate();
  const { user, token, logout, refreshUser } = useAuth();
  const { draftUrl, setDraftUrl, jobs, activities } = useSession();

  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);

  const [orders, setOrders] = useState<BillingOrder[]>([]);
  const [licenseInput, setLicenseInput] = useState('');
  const [licenseStatus, setLicenseStatus] = useState('');
  const [licenseError, setLicenseError] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [copiedLicense, setCopiedLicense] = useState(false);

  useEffect(() => {
    if (!token) {
      setProjects([]);
      setOrders([]);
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

    fetch(`${API_URL}/api/v1/billing/status`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!cancelled && Array.isArray(body?.orders)) {
          setOrders(body.orders as BillingOrder[]);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [token, jobs.length, user?.plan]);

  async function handleDeleteProject(id: string) {
    if (!token) return;
    setProjects((prev) => prev.filter((p) => p.id !== id));
    await fetch(`${API_URL}/api/v1/videos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }

  async function handleRedeemLicense(e: FormEvent) {
    e.preventDefault();
    setLicenseError('');
    setLicenseStatus('');
    if (!token) {
      setLicenseError('Sign in to redeem a license key.');
      return;
    }
    const clean = licenseInput.trim().toUpperCase();
    if (!clean) {
      setLicenseError('Enter a license key like SHRT-CRTR-XXXX-XXXX-XXXX.');
      return;
    }
    setRedeeming(true);
    try {
      const res = await fetch(`${API_URL}/api/v1/billing/redeem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ licenseKey: clean }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        throw new Error(body?.error || 'Invalid license key.');
      }
      setLicenseStatus(`Activated ${body.plan} license!`);
      setLicenseInput('');
      await refreshUser();
    } catch (err) {
      setLicenseError(err instanceof Error ? err.message : 'Could not redeem license key.');
    } finally {
      setRedeeming(false);
    }
  }

  function copyUserLicense() {
    if (!user?.licenseKey) return;
    navigator.clipboard.writeText(user.licenseKey).then(() => {
      setCopiedLicense(true);
      setTimeout(() => setCopiedLicense(false), 2000);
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
    const target = `/url?video=${encodeURIComponent(parsed.canonicalUrl)}`;
    if (!user || !token) {
      navigate(`/signup?redirect=${encodeURIComponent(target)}`);
      return;
    }
    navigate(target);
  }

  const displayName = user?.name || user?.email || 'Guest workspace';
  const avatarInitial = (displayName[0] || 'S').toUpperCase();
  const activeOrRecentJobs = jobs.slice(0, 4);
  const quotaLimit = user?.quota?.limit ?? 3;
  const quotaUsed = user?.creditsUsed ?? 0;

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
            <small>
              {user
                ? `${user.plan} · ${quotaUsed}/${quotaLimit} videos`
                : 'Free preview · up to 3 videos'}
            </small>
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
          <a href="#billing" className="creator-nav-link" onClick={() => setMenuOpen(false)}>
            <CreditCard size={18} /> Plan &amp; License
          </a>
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
          <strong>Pay Once.<br />Clip Forever.</strong>
          <p>
            {user?.plan === 'FREE' || !user
              ? 'Try up to 3 videos free or unlock a one-time license.'
              : `${user.plan} license active on your account.`}
          </p>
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
              <Sparkles size={17} /> {user ? 'Find my clips' : 'Sign up / Sign in to create'} <ArrowRight size={18} />
            </button>
            <p id="creator-hint" className="creator-hint">
              {user ? (
                `${quotaUsed} of ${quotaLimit} ${user.plan} plan videos used.`
              ) : (
                <>
                  Account required to create videos —{' '}
                  <Link to="/signin?redirect=%2Fstudio" className="text-app-accent hover:underline font-semibold">
                    Sign in
                  </Link>{' '}
                  or{' '}
                  <Link to="/signup?redirect=%2Fstudio" className="text-app-accent hover:underline font-semibold">
                    Create a free account
                  </Link>
                  .
                </>
              )}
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

        <section id="billing" className="creator-samples" style={{ marginBottom: 42 }} aria-labelledby="billing-title">
          <div className="creator-section-heading">
            <div>
              <p className="creator-eyebrow">ONE-TIME LICENSE &amp; QUOTA</p>
              <h2 id="billing-title">Plan &amp; License Management</h2>
            </div>
            <span className="creator-demo-badge">{user ? user.plan : 'GUEST'}</span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl border border-app-border bg-app-surface flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-mono text-app-accent font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck size={14} /> Current Plan
                  </span>
                  <span className="text-xs font-mono text-app-muted">
                    {quotaUsed} / {quotaLimit} videos used
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-app-inset border border-app-border overflow-hidden mb-3">
                  <div
                    className="h-full bg-app-accent rounded-full transition-all"
                    style={{ width: `${Math.min(100, Math.round((quotaUsed / Math.max(1, quotaLimit)) * 100))}%` }}
                  />
                </div>
                {user?.licenseKey ? (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-app-inset border border-app-accent/30 text-xs font-mono">
                    <span className="text-app-accent truncate">{user.licenseKey}</span>
                    <button
                      type="button"
                      onClick={copyUserLicense}
                      className="text-app-muted hover:text-app-text cursor-pointer shrink-0"
                      aria-label="Copy license key"
                    >
                      {copiedLicense ? <Check size={14} className="text-app-accent" /> : <Copy size={14} />}
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-app-muted">
                    Test in Free Sandbox Mode ($0) or upgrade once to unlock lifetime Creator/Agency quotas.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {(!user || user.plan === 'FREE') && onOpenPricing && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenPricing('Creator Lifetime', '$49 one-time')}
                      className="btn-nord-cyan px-4 py-2 text-xs font-bold cursor-pointer"
                    >
                      Upgrade Creator ($49)
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPricing('Studio Agency', '$149 one-time')}
                      className="btn-nord-dark px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Agency ($149)
                    </button>
                  </>
                )}
                {user?.plan === 'CREATOR' && onOpenPricing && (
                  <button
                    type="button"
                    onClick={() => onOpenPricing('Studio Agency', '$149 one-time')}
                    className="btn-nord-dark px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Upgrade to Agency ($149)
                  </button>
                )}
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-app-border bg-app-surface flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-app-muted uppercase tracking-wider flex items-center gap-1.5 mb-2">
                  <KeyRound size={14} className="text-app-accent" /> Activate License Key
                </div>
                <form onSubmit={handleRedeemLicense} className="flex gap-2">
                  <input
                    type="text"
                    value={licenseInput}
                    onChange={(e) => {
                      setLicenseInput(e.target.value);
                      setLicenseError('');
                      setLicenseStatus('');
                    }}
                    placeholder="SHRT-CRTR-XXXX-XXXX-XXXX"
                    className="flex-1 min-w-0 px-3 py-2 bg-app-inset border border-app-border rounded-xl text-xs font-mono text-app-text uppercase focus:outline-none focus:border-app-accent"
                  />
                  <button
                    type="submit"
                    disabled={redeeming}
                    className="btn-nord-cyan px-4 py-2 text-xs font-bold cursor-pointer shrink-0"
                  >
                    {redeeming ? 'Checking…' : 'Activate'}
                  </button>
                </form>
                {licenseError && <p className="mt-2 text-xs font-mono text-red-400">{licenseError}</p>}
                {licenseStatus && <p className="mt-2 text-xs font-mono text-app-accent">{licenseStatus}</p>}
              </div>

              {orders.length > 0 && (
                <div className="text-[11px] font-mono text-app-subtle border-t border-app-border pt-2.5">
                  Latest order: <strong className="text-app-text">{orders[0].plan}</strong> · {orders[0].status} ({orders[0].provider})
                </div>
              )}
            </div>
          </div>
        </section>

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
