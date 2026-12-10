import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { ProcessingState } from '../components/ProcessingState';
import { StudioResults, type ApiData } from '../components/StudioResults';
import { API_URL } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useSession } from '../lib/session-context';
import { parseYouTubeUrl } from '../lib/youtube';

export const UrlPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { token } = useAuth();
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

  // Resolve active job either by explicit ?job= param or matching video in session
  const matchedJob =
    (jobIdParam ? jobs.find((j) => j.jobId === jobIdParam) : undefined) ||
    (!projectId && url ? findJobForVideo(url) : undefined);

  const activeJobId = jobIdParam || matchedJob?.jobId || '';
  const activeJobResult = activeJobId ? jobResults[activeJobId] : undefined;

  // Load saved PostgreSQL project when ?project=<id> is present
  useEffect(() => {
    if (!projectId) {
      setProjectData(null);
      setProjectError('');
      return;
    }

    const controller = new AbortController();
    setProjectError('');

    const loadSavedProject = async () => {
      try {
        if (!token) {
          throw new Error('Sign in to view saved projects.');
        }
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
  }, [projectId, token, recordActivity, setDraftUrl]);

  // Attach to ?job=<id> or start/reattach job for ?video=<url> cleanly without restarting on Back/Forward
  useEffect(() => {
    if (projectId || !url) return;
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
  }, [projectId, url, jobIdParam, token, startOrAttachJob, attachExistingJob, searchParams, setSearchParams, setDraftUrl]);

  async function handleForceRetry(targetUrl?: string) {
    const raw = targetUrl || url || matchedJob?.videoUrl || '';
    if (!raw) return;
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

  const effectiveError = projectId
    ? projectError
    : startError || (matchedJob?.status === 'FAILED' ? matchedJob.error || 'Video processing failed.' : '');

  if (effectiveError) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] px-4">
        <div className="text-center bg-red-900/10 p-10 rounded-3xl border border-red-500/20 max-w-md w-full">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-5">
            <span className="text-2xl">⚠️</span>
          </div>
          <h2 className="text-xl text-red-400 font-bold font-display mb-2">
            {projectId ? 'Could Not Open Project' : 'Processing Failed'}
          </h2>
          <p className="text-app-muted text-sm mb-6">{effectiveError}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {projectId && !token && (
              <Link
                to={`/signin?redirect=${encodeURIComponent(`/url?project=${encodeURIComponent(projectId)}`)}`}
                className="btn-nord-cyan px-5 py-2.5 text-sm font-semibold"
              >
                Sign in &amp; open project
              </Link>
            )}
            {!projectId && (url || matchedJob?.videoUrl) && (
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
      wakeStatus={matchedJob?.wakeStatus}
      stage={matchedJob?.stage}
      progress={matchedJob?.progress}
      message={matchedJob?.message}
    />
  );
};
