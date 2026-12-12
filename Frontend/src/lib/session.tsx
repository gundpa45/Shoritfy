import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ApiData } from '../components/StudioResults';
import { API_URL } from './api';
import { useAuth } from './auth-context';
import {
  SessionContext,
  type DemoEditorState,
  type SessionActivity,
  type SessionJob,
  type WorkspaceUiState,
} from './session-context';
import { parseYouTubeUrl } from './youtube';

const SESSION_STORAGE_KEY = 'shortify_session_v1';

interface PersistedSessionState {
  draftUrl: string;
  jobs: SessionJob[];
  activities: SessionActivity[];
  lastWorkRoute: string;
  workspaceStates: Record<string, WorkspaceUiState>;
  demoState: DemoEditorState;
}

const DEFAULT_DEMO_STATE: DemoEditorState = {
  clipId: 'clip-1',
  captionStyle: 'hormozi',
  customTranscripts: {},
};

const DEFAULT_WORKSPACE_STATE: WorkspaceUiState = {
  selectedClipIdx: 0,
  showTranscript: false,
  showSourceVideo: false,
};

function readPersistedState(): PersistedSessionState {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return {
        draftUrl: '',
        jobs: [],
        activities: [],
        lastWorkRoute: '',
        workspaceStates: {},
        demoState: DEFAULT_DEMO_STATE,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedSessionState>;
    return {
      draftUrl: typeof parsed.draftUrl === 'string' ? parsed.draftUrl : '',
      jobs: Array.isArray(parsed.jobs) ? parsed.jobs.slice(0, 15) : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities.slice(0, 20) : [],
      lastWorkRoute: typeof parsed.lastWorkRoute === 'string' ? parsed.lastWorkRoute : '',
      workspaceStates:
        parsed.workspaceStates && typeof parsed.workspaceStates === 'object'
          ? parsed.workspaceStates
          : {},
      demoState:
        parsed.demoState && typeof parsed.demoState === 'object'
          ? {
              clipId: parsed.demoState.clipId || 'clip-1',
              captionStyle: parsed.demoState.captionStyle || 'hormozi',
              customTranscripts: parsed.demoState.customTranscripts || {},
            }
          : DEFAULT_DEMO_STATE,
    };
  } catch {
    return {
      draftUrl: '',
      jobs: [],
      activities: [],
      lastWorkRoute: '',
      workspaceStates: {},
      demoState: DEFAULT_DEMO_STATE,
    };
  }
}

async function waitForBackend(onStatus: (msg: string) => void): Promise<void> {
  const MAX_RETRIES = 8;
  const INITIAL_DELAY = 2000;

  for (let i = 0; i < MAX_RETRIES; i++) {
    try {
      onStatus(i === 0 ? 'Connecting to servers…' : `Waking up servers… (attempt ${i + 1}/${MAX_RETRIES})`);
      const res = await fetch(`${API_URL}/health`, { mode: 'cors' });
      if (res.ok) {
        onStatus('');
        return;
      }
    } catch {
      // retry until timeout
    }

    const delay = INITIAL_DELAY * Math.pow(1.4, i);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  onStatus('');
}

interface BackendJobPayload {
  success?: boolean;
  jobId: string;
  url?: string;
  videoId?: string;
  status: 'QUEUED' | 'PROCESSING' | 'DONE' | 'FAILED';
  stage: string;
  progress: number;
  message: string;
  data?: ApiData;
  error?: string;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const { token, refreshUser } = useAuth();
  const initialRef = useRef<PersistedSessionState | null>(null);
  if (!initialRef.current) {
    initialRef.current = readPersistedState();
  }

  const [draftUrl, setDraftUrlState] = useState(initialRef.current.draftUrl);
  const [jobs, setJobs] = useState<SessionJob[]>(initialRef.current.jobs);
  const [jobResults, setJobResults] = useState<Record<string, ApiData>>({});
  const [activities, setActivities] = useState<SessionActivity[]>(initialRef.current.activities);
  const [lastWorkRoute, setLastWorkRouteState] = useState(initialRef.current.lastWorkRoute);
  const [workspaceStates, setWorkspaceStates] = useState<Record<string, WorkspaceUiState>>(
    initialRef.current.workspaceStates,
  );
  const [demoState, setDemoState] = useState<DemoEditorState>(initialRef.current.demoState);

  const activePollersRef = useRef<Set<string>>(new Set());
  const inFlightStartsRef = useRef<Map<string, Promise<SessionJob>>>(new Map());
  const jobsRef = useRef<SessionJob[]>(jobs);
  jobsRef.current = jobs;
  const tokenRef = useRef<string | null>(token);
  const prevTokenRef = useRef<string | null>(token);
  tokenRef.current = token;

  // Clear private user session jobs when signing out
  useEffect(() => {
    if (prevTokenRef.current && !token) {
      setJobs([]);
      setJobResults({});
      setActivities([]);
      setLastWorkRouteState('');
      try {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    prevTokenRef.current = token;
  }, [token]);

  // Persist lightweight session state in sessionStorage so Back/Forward & reloads preserve full context
  useEffect(() => {
    try {
      const payload: PersistedSessionState = {
        draftUrl,
        jobs: jobs.slice(0, 15),
        activities: activities.slice(0, 20),
        lastWorkRoute,
        workspaceStates,
        demoState,
      };
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota issues
    }
  }, [draftUrl, jobs, activities, lastWorkRoute, workspaceStates, demoState]);

  const setDraftUrl = useCallback((nextUrl: string) => {
    setDraftUrlState(nextUrl);
  }, []);

  const setLastWorkRoute = useCallback((route: string) => {
    setLastWorkRouteState(route);
  }, []);

  const recordActivity = useCallback((item: Omit<SessionActivity, 'id' | 'timestamp'>) => {
    setActivities((prev) => {
      const latest = prev[0];
      if (latest && latest.title === item.title && latest.route === item.route && latest.detail === item.detail) {
        return prev;
      }
      const next: SessionActivity = {
        ...item,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
      };
      return [next, ...prev].slice(0, 20);
    });
  }, []);

  const upsertJob = useCallback((jobId: string, patch: Partial<SessionJob> & { videoUrl?: string }) => {
    setJobs((prev) => {
      const idx = prev.findIndex((j) => j.jobId === jobId);
      const now = Date.now();
      if (idx === -1) {
        const created: SessionJob = {
          jobId,
          videoUrl: patch.videoUrl || '',
          status: patch.status || 'QUEUED',
          stage: patch.stage || 'QUEUED',
          progress: patch.progress ?? 5,
          message: patch.message || 'Queued…',
          createdAt: patch.createdAt ?? now,
          updatedAt: now,
          ...patch,
        };
        return [created, ...prev].slice(0, 15);
      }
      const updated: SessionJob = {
        ...prev[idx],
        ...patch,
        updatedAt: now,
      };
      const copy = [...prev];
      copy[idx] = updated;
      return copy;
    });
  }, []);

  const applyJobPayload = useCallback(
    (payload: BackendJobPayload, fallbackVideoUrl?: string) => {
      const resultData = payload.data;
      const details = resultData?.data?.videoDetails;
      const resolvedUrl =
        payload.url || resultData?.data?.sourceUrl || fallbackVideoUrl || '';

      if (resultData?.data) {
        setJobResults((prev) => ({ ...prev, [payload.jobId]: resultData }));
      }

      upsertJob(payload.jobId, {
        videoUrl: resolvedUrl,
        videoId: payload.videoId || resultData?.data?.videoId,
        status: payload.status,
        stage: payload.stage,
        progress: payload.progress,
        message: payload.message,
        wakeStatus: '',
        error: payload.error,
        title: details?.title,
        thumbnail: details?.thumbnail,
        clipsCount: resultData?.data?.clips?.length,
        projectId: resultData?.data?.id,
      });

      if (payload.status === 'DONE' && resultData?.data) {
        recordActivity({
          kind: 'job',
          title: `Generated ${resultData.data.clips.length} clip(s)`,
          detail: details?.title || resolvedUrl,
          route: `/url?video=${encodeURIComponent(resolvedUrl)}&job=${encodeURIComponent(payload.jobId)}`,
        });
        void refreshUser();
      }
    },
    [recordActivity, refreshUser, upsertJob],
  );

  const pollJobUntilComplete = useCallback(
    async (jobId: string, fallbackVideoUrl?: string) => {
      if (activePollersRef.current.has(jobId)) return;
      const activeToken = tokenRef.current;
      if (!activeToken) return;
      activePollersRef.current.add(jobId);

      try {
        while (true) {
          const authNow = tokenRef.current;
          if (!authNow) return;
          const pollRes = await fetch(`${API_URL}/api/v1/jobs/${encodeURIComponent(jobId)}`, {
            headers: { Authorization: `Bearer ${authNow}` },
          });
          if (!pollRes.ok) {
            const errBody = await pollRes.json().catch(() => null);
            upsertJob(jobId, {
              status: 'FAILED',
              stage: 'FAILED',
              error: errBody?.error || `Job not found or expired (${pollRes.status})`,
              message: errBody?.error || `Job not found or expired (${pollRes.status})`,
            });
            return;
          }

          const payload = (await pollRes.json()) as BackendJobPayload;
          applyJobPayload(payload, fallbackVideoUrl);

          if (payload.status === 'DONE' || payload.status === 'FAILED') {
            return;
          }

          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      } catch (err) {
        upsertJob(jobId, {
          status: 'FAILED',
          stage: 'FAILED',
          error: err instanceof Error ? err.message : 'Lost connection while checking job status.',
          message: err instanceof Error ? err.message : 'Lost connection while checking job status.',
        });
      } finally {
        activePollersRef.current.delete(jobId);
      }
    },
    [applyJobPayload, upsertJob],
  );

  // Automatically resume any jobs saved in sessionStorage when signed in
  useEffect(() => {
    if (!token) return;
    for (const job of jobsRef.current) {
      if (
        (job.status === 'QUEUED' || job.status === 'PROCESSING') &&
        !job.jobId.startsWith('pending_') &&
        !activePollersRef.current.has(job.jobId)
      ) {
        void pollJobUntilComplete(job.jobId, job.videoUrl);
      } else if (job.status === 'DONE' && !jobResults[job.jobId] && !job.jobId.startsWith('pending_')) {
        void fetch(`${API_URL}/api/v1/jobs/${encodeURIComponent(job.jobId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((payload: BackendJobPayload | null) => {
            if (payload?.data) applyJobPayload(payload, job.videoUrl);
          })
          .catch(() => {});
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Sync user's recent server-side jobs when logged in
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch(`${API_URL}/api/v1/jobs`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { success?: boolean; jobs?: BackendJobPayload[] } | null) => {
        if (cancelled || !Array.isArray(body?.jobs)) return;
        for (const item of body.jobs) {
          applyJobPayload(item);
          if (item.status === 'QUEUED' || item.status === 'PROCESSING') {
            void pollJobUntilComplete(item.jobId, item.url);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, applyJobPayload, pollJobUntilComplete]);

  const attachExistingJob = useCallback(
    (jobId: string) => {
      if (!jobId || jobId.startsWith('pending_')) return;
      const existing = jobsRef.current.find((j) => j.jobId === jobId);
      if (existing?.status === 'DONE' && jobResults[jobId]) {
        return;
      }
      if (!activePollersRef.current.has(jobId)) {
        void pollJobUntilComplete(jobId, existing?.videoUrl);
      }
    },
    [jobResults, pollJobUntilComplete],
  );

  const findJobForVideo = useCallback((rawUrl: string): SessionJob | undefined => {
    const parsed = parseYouTubeUrl(rawUrl);
    const targetUrl = parsed?.canonicalUrl || rawUrl.trim();
    const targetId = parsed?.videoId;

    return jobsRef.current.find((job) => {
      if (job.status === 'FAILED') return false;
      if (targetId && job.videoId === targetId) return true;
      return job.videoUrl === targetUrl;
    });
  }, []);

  const startOrAttachJob = useCallback(
    async (
      rawUrl: string,
      authToken: string | null,
      options?: { force?: boolean },
    ): Promise<SessionJob> => {
      if (!authToken) {
        throw new Error('Please sign in or create an account to generate clips.');
      }
      const parsed = parseYouTubeUrl(rawUrl);
      const canonicalUrl = parsed?.canonicalUrl || rawUrl.trim();
      const videoId = parsed?.videoId;
      const startKey = `${options?.force ? 'force:' : ''}${videoId || canonicalUrl}`;

      const pendingStart = inFlightStartsRef.current.get(startKey);
      if (pendingStart) {
        return pendingStart;
      }

      if (!options?.force) {
        const existing = jobsRef.current.find((job) => {
          if (job.status === 'FAILED') return false;
          if (videoId && job.videoId === videoId) return true;
          return job.videoUrl === canonicalUrl;
        });
        if (existing) {
          if (existing.status === 'QUEUED' || existing.status === 'PROCESSING') {
            void pollJobUntilComplete(existing.jobId, canonicalUrl);
          } else if (existing.status === 'DONE' && !jobResults[existing.jobId]) {
            void pollJobUntilComplete(existing.jobId, canonicalUrl);
          }
          return existing;
        }
      }

      const startPromise = (async (): Promise<SessionJob> => {
        const tempId = `pending_${Date.now().toString(36)}`;
        upsertJob(tempId, {
          videoUrl: canonicalUrl,
          videoId,
          status: 'QUEUED',
          stage: 'CONNECTING',
          progress: 2,
          wakeStatus: 'Connecting to servers…',
          message: 'Connecting to servers…',
        });

        await waitForBackend((msg) => {
          upsertJob(tempId, {
            wakeStatus: msg,
            message: msg || 'Servers ready — creating pipeline job…',
          });
        });

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        };

        const jobRes = await fetch(`${API_URL}/api/v1/jobs`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ url: canonicalUrl, force: Boolean(options?.force) }),
        });

        if (!jobRes.ok) {
          const errBody = await jobRes.json().catch(() => null);
          const msg = errBody?.error || errBody?.errors?.[0]?.msg || `Server error (${jobRes.status})`;
          setJobs((prev) => prev.filter((j) => j.jobId !== tempId));
          throw new Error(msg);
        }

        const created = (await jobRes.json()) as BackendJobPayload;
        setJobs((prev) => prev.filter((j) => j.jobId !== tempId));
        applyJobPayload(created, canonicalUrl);

        recordActivity({
          kind: 'job',
          title: 'Started clip extraction',
          detail: canonicalUrl,
          route: `/url?video=${encodeURIComponent(canonicalUrl)}&job=${encodeURIComponent(created.jobId)}`,
        });

        void pollJobUntilComplete(created.jobId, canonicalUrl);

        return {
          jobId: created.jobId,
          videoUrl: canonicalUrl,
          videoId: created.videoId || videoId,
          status: created.status,
          stage: created.stage,
          progress: created.progress,
          message: created.message,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
      })().finally(() => {
        inFlightStartsRef.current.delete(startKey);
      });

      inFlightStartsRef.current.set(startKey, startPromise);
      return startPromise;
    },
    [applyJobPayload, jobResults, pollJobUntilComplete, recordActivity, upsertJob],
  );

  const getWorkspaceState = useCallback(
    (key: string): WorkspaceUiState => workspaceStates[key] || DEFAULT_WORKSPACE_STATE,
    [workspaceStates],
  );

  const setWorkspaceState = useCallback((key: string, patch: Partial<WorkspaceUiState>) => {
    setWorkspaceStates((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || DEFAULT_WORKSPACE_STATE),
        ...patch,
      },
    }));
  }, []);

  const updateDemoState = useCallback((patch: Partial<DemoEditorState>) => {
    setDemoState((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearSessionHistory = useCallback(() => {
    setJobs([]);
    setActivities([]);
    setLastWorkRouteState('');
    setWorkspaceStates({});
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return (
    <SessionContext.Provider
      value={{
        draftUrl,
        setDraftUrl,
        jobs,
        jobResults,
        activities,
        lastWorkRoute,
        setLastWorkRoute,
        demoState,
        updateDemoState,
        getWorkspaceState,
        setWorkspaceState,
        recordActivity,
        startOrAttachJob,
        attachExistingJob,
        findJobForVideo,
        clearSessionHistory,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}
