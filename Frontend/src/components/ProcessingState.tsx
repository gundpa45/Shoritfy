import { useEffect, useState } from 'react';
import { Check, CircleDashed, Sparkles, Wifi } from 'lucide-react';
import './ProcessingState.css';

const fallbackMessages = [
  'Fetching YouTube metadata…',
  'Downloading high-definition source video…',
  'Transcribing audio with Whisper & scoring viral hooks…',
  'Rendering your short clips with FFmpeg…',
];

interface ProcessingStateProps {
  url: string;
  wakeStatus?: string;
  stage?: string;
  progress?: number;
  message?: string;
}

export function ProcessingState({ url, wakeStatus, stage, progress, message }: ProcessingStateProps) {
  const [msgIdx, setMsgIdx] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setMsgIdx((prev) => (prev + 1) % fallbackMessages.length), 5000);
    return () => window.clearInterval(timer);
  }, []);

  if (wakeStatus) {
    return (
      <section className="processing-wrap" aria-live="polite" aria-label="Connecting to servers">
        <div className="processing-card">
          <span className="processing-icon waking"><Wifi size={26} /></span>
          <p className="processing-kicker">CONNECTING</p>
          <h1>Waking up the servers.</h1>
          <p className="processing-message">{wakeStatus}</p>
          <div className="processing-track" role="progressbar" aria-label="Server wake-up"><span /></div>
          <p className="processing-note">
            Cloud worker containers can take 30–60 seconds to wake up on the first request.
          </p>
          <p className="processing-source">Source: {url}</p>
        </div>
      </section>
    );
  }

  const pct = typeof progress === 'number' && progress > 0 ? Math.min(100, progress) : undefined;
  const step1Done = stage === 'DOWNLOADING' || stage === 'AI_PROCESSING' || stage === 'DONE';
  const step2Done = stage === 'AI_PROCESSING' || stage === 'DONE';
  const step3Done = stage === 'DONE';

  return (
    <section className="processing-wrap" aria-live="polite" aria-label="Video processing">
      <div className="processing-card">
        <span className="processing-icon"><Sparkles size={26} /></span>
        <p className="processing-kicker">
          SHORTIFY AI PIPELINE{pct !== undefined ? ` · ${pct}%` : ''}
        </p>
        <h1>Finding the good parts.</h1>
        <p className="processing-message">{message || fallbackMessages[msgIdx]}</p>
        <div
          className="processing-track"
          role="progressbar"
          aria-label="Processing video"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span
            style={
              pct !== undefined
                ? { width: `${pct}%`, animation: 'none', transition: 'width 0.5s ease' }
                : undefined
            }
          />
        </div>
        <div className="processing-steps">
          <span>
            <Check size={16} /> Metadata &amp; link
          </span>
          <span className={step1Done ? '' : 'pending'}>
            {step2Done ? <Check size={16} /> : <CircleDashed size={16} />} Video downloaded
          </span>
          <span className={step2Done ? '' : 'pending'}>
            {step3Done ? <Check size={16} /> : <CircleDashed size={16} />} AI highlights &amp; render
          </span>
        </div>
        <p className="processing-note">
          This usually takes 1–3 minutes depending on video length. Your clips will open here automatically.
        </p>
        <p className="processing-source">Source: {url}</p>
      </div>
    </section>
  );
}
