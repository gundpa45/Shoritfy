import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { ProcessingState } from '../components/ProcessingState';
import { StudioResults, type ApiData } from '../components/StudioResults';
import { API_URL } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useSession } from '../lib/session-context';
import { parseYouTubeUrl } from '../lib/youtube';

interface UrlPageProps {
  onOpenPricing?: (planName?: string, price?: string) => void;
}

export const UrlPage = ({ onOpenPricing }: UrlPageProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, token, loading: authLoading } = useAuth();
  const {
    jobs,
    jobResults,
    startOrAttachJob,
    attachExistingJob,
    findJobForVideo,
    recordActivity,
    setDraftUrl,
  } = useSession();

  const url = searchParams.get('video') || '';
  const jobIdParam = searchParams.get('job') || '';
  const projectId = searchParams.get('project') || '';

  const [projectData, setProjectData] = useState<ApiData | null>(null);
  const [projectError, setProjectError] = useState('');
  const [startError, setStartError] = useState('');
  const [retrying, setRetrying] = useState(false);

  const matchedJob =
    (jobIdParam ? jobs.find((j) => j.jobId === jobIdParam) : undefined) ||
    (!projectId && url ? findJobForVideo(url) : undefined);

  const activeJobId = jobIdParam || matchedJob?.jobId || '';
  const activeJobResult = activeJobId ? jobResults[activeJobId] : undefined;

  useEffect(() => {
    if (url) {
      const parsed = parseYouTubeUrl(url);
      if (parsed) setDraftUrl(parsed.canonicalUrl);
    }
  }, [url, setDraftUrl]);

  useEffect(() => {
    if (!projectId) {
      setProjectData(null);
      setProjectError('');
      return;
    }
    if (authLoading || !token) return;

    const controller = new AbortController();
    setProjectError('');

    const loadSavedProject = async () => {
      try {
        const res = await fetch(`${API_URL}/api/v1/videos/${encodeURIComponent(projectId)}`, {
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.data) {
          throw new Error(body?.error || `Could not load project (${res.status})`);
        }
        const loaded = body as ApiData;
        setProjectData(loaded);
        if (loaded.data.sourceUrl) {
          setDraftUrl(loaded.data.sourceUrl);
        }
        recordActivity({
          kind: 'project',
          title: 'Opened saved project',
          detail: loaded.data.videoDetails.title,
          route: `/url?project=${encodeURIComponent(projectId)}`,
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        setProjectError(err instanceof Error ? err.message : 'Could not load project.');
      }
    };

    void loadSavedProject();
    return () => controller.abort();
  }, [projectId, token, authLoading, recordActivity, setDraftUrl]);

  useEffect(() => {
    if (authLoading || !user || !token || projectId || !url) return;
    let cancelled = false;

    const parsed = parseYouTubeUrl(url);
    if (parsed) {
      setDraftUrl(parsed.canonicalUrl);
    }

    if (jobIdParam) {
      attachExistingJob(jobIdParam);
      return;
    }

    setStartError('');
    void startOrAttachJob(url, token)
      .then((job) => {
        if (cancelled) return;
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('video', job.videoUrl || parsed?.canonicalUrl || url);
        nextParams.set('job', job.jobId);
        setSearchParams(nextParams, { replace: true });
      })
      .catch((err) => {
        if (cancelled) return;
        setStartError(err instanceof Error ? err.message : 'Failed to start processing.');
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, token, projectId, url, jobIdParam, startOrAttachJob, attachExistingJob, searchParams, setSearchParams, setDraftUrl]);

  async function handleForceRetry(targetUrl?: string) {
    const raw = targetUrl || url || matchedJob?.videoUrl || '';
    if (!raw || !token) return;
    setRetrying(true);
    setStartError('');
    try {
      const freshJob = await startOrAttachJob(raw, token, { force: true });
      const nextParams = new URLSearchParams();
      nextParams.set('video', freshJob.videoUrl);
      nextParams.set('job', freshJob.jobId);
      setSearchParams(nextParams, { replace: true });
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Could not restart processing.');
    } finally {
      setRetrying(false);
    }
  }

  if (!url && !projectId && !jobIdParam) {
    return (
      <div className="min-h-[60vh] grid place-items-center text-center px-4">
        <div>
          <h1 className="text-2xl font-bold mb-3">Start with a YouTube link</h1>
          <button className="btn-nord-cyan px-5 py-3 cursor-pointer" onClick={() => navigate('/studio')}>
            Open Creator Studio
          </button>
        </div>
      </div>
    );
  }

  if (!authLoading && (!user || !token)) {
    const currentRedirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return (
      <div className="flex items-center justify-center min-h-[65vh] px-4">
        <div className="text-center bg-app-surface p-8 sm:p-10 rounded-3xl border border-app-border max-w-md w-full shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-app-accent/15 border border-app-accent/35 text-app-accent flex items-center justify-center mx-auto mb-5">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl sm:text-2xl text-app-text font-extrabold font-display mb-2">
            Account Required to Create Clips
          </h2>
          <p className="text-app-muted text-sm mb-4">
            Sign in or create a free Shortify account to process YouTube videos and save generated clips.
          </p>
          {url && (
            <p className="text-xs font-mono text-app-subtle bg-app-inset border border-app-border rounded-xl px-3 py-2 mb-6 truncate">
              Queued link: {url}
            </p>
          )}
          <div className="flex flex-col gap-2.5">
            <Link
              to={`/signup?redirect=${currentRedirect}`}
              className="btn-nord-cyan w-full py-3 rounded-xl text-sm font-bold"
            >
              Create Free Account (3 Videos Included)
            </Link>
            <Link
              to={`/signin?redirect=${currentRedirect}`}
              className="btn-nord-dark w-full py-2.5 rounded-xl text-xs font-semibold"
            >
              Already have an account? Sign in
            </Link>
            <button
              type="button"
              onClick={() => navigate('/studio')}
              className="text-xs font-mono text-app-muted hover:text-app-text mt-2 cursor-pointer"
            >
              ← Back to Creator Studio
            </button>
          </div>
        </div>
      </div>
    );
  }

  const effectiveError = projectId
    ? projectError
    : startError || (matchedJob?.status === 'FAILED' ? matchedJob.error || 'Video processing failed.' : '');

  const isQuotaError =
    effectiveError.toLowerCase().includes('limit') ||
    effectiveError.toLowerCase().includes('upgrade');

  if (effectiveError) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] px-4">
        <div className="text-center bg-red-900/10 p-10 rounded-3xl border border-red-500/20 max-w-md w-full">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-5">
            <span className="text-2xl">{isQuotaError ? '🔒' : '⚠️'}</span>
          </div>
          <h2 className="text-xl text-red-400 font-bold font-display mb-2">
            {projectId
              ? 'Could Not Open Project'
              : isQuotaError
                ? 'Free Plan Limit Reached'
                : 'Processing Failed'}
          </h2>
          <p className="text-app-muted text-sm mb-6">{effectiveError}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {isQuotaError && onOpenPricing && (
              <button
                type="button"
                onClick={() => onOpenPricing('Creator Lifetime', '$49 one-time')}
                className="btn-nord-cyan px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Unlock Creator License — $49
              </button>
            )}
            {!projectId && !isQuotaError && (url || matchedJob?.videoUrl) && (
              <button
                type="button"
                disabled={retrying}
                onClick={() => void handleForceRetry()}
                className="btn-nord-cyan px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                {retrying ? 'Retrying…' : 'Try Again'}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/studio')}
              className="px-5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm font-semibold hover:bg-red-500/20 transition-colors cursor-pointer"
            >
              ← Back to Creator Studio
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeData = projectId ? projectData : activeJobResult;

  if (activeData) {
    const workspaceKey = projectId
      ? `project:${projectId}`
      : activeJobId
        ? `job:${activeJobId}`
        : `video:${activeData.data.videoId}`;

    return (
      <StudioResults
        apiData={activeData}
        workspaceKey={workspaceKey}
        onBack={() => navigate('/studio')}
        onReprocess={
          activeData.data.sourceUrl
            ? () => void handleForceRetry(activeData.data.sourceUrl)
            : undefined
        }
      />
    );
  }

  return (
    <ProcessingState
      url={url || matchedJob?.videoUrl || `Loading saved project ${projectId}…`}
      wakeStatus={authLoading ? 'Checking your account session…' : matchedJob?.wakeStatus}
      stage={matchedJob?.stage}
      progress={matchedJob?.progress}
      message={matchedJob?.message}
    />
  );
};
