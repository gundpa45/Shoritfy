import { createContext, useContext } from 'react';
import type { ApiData } from '../components/StudioResults';

export type SessionJobStatus = 'QUEUED' | 'PROCESSING' | 'DONE' | 'FAILED';

export interface SessionJob {
  jobId: string;
  videoUrl: string;
  videoId?: string;
  status: SessionJobStatus;
  stage: string;
  progress: number;
  message: string;
  wakeStatus?: string;
  title?: string;
  thumbnail?: string;
  clipsCount?: number;
  projectId?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceUiState {
  selectedClipIdx: number;
  showTranscript: boolean;
  showSourceVideo: boolean;
}

export type CaptionStyleOption = 'hormozi' | 'beast' | 'minimal' | 'neon';

export interface DemoEditorState {
  clipId: string;
  captionStyle: CaptionStyleOption;
  customTranscripts: Record<string, string>;
}

export interface SessionActivity {
  id: string;
  title: string;
  detail: string;
  route: string;
  timestamp: number;
  kind: 'job' | 'project' | 'navigation' | 'editor';
}

export interface SessionContextValue {
  draftUrl: string;
  setDraftUrl: (url: string) => void;
  jobs: SessionJob[];
  jobResults: Record<string, ApiData>;
  activities: SessionActivity[];
  lastWorkRoute: string;
  setLastWorkRoute: (route: string) => void;
  demoState: DemoEditorState;
  updateDemoState: (patch: Partial<DemoEditorState>) => void;
  getWorkspaceState: (key: string) => WorkspaceUiState;
  setWorkspaceState: (key: string, patch: Partial<WorkspaceUiState>) => void;
  recordActivity: (item: Omit<SessionActivity, 'id' | 'timestamp'>) => void;
  startOrAttachJob: (
    rawUrl: string,
    token: string | null,
    options?: { force?: boolean },
  ) => Promise<SessionJob>;
  attachExistingJob: (jobId: string) => void;
  findJobForVideo: (rawUrl: string) => SessionJob | undefined;
  clearSessionHistory: () => void;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used inside SessionProvider');
  }
  return ctx;
}
