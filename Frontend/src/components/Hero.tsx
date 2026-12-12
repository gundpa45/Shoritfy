import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, Flame, Play, Sparkles, CheckCircle2, Globe, Zap, ShieldCheck, Activity, ArrowRight } from 'lucide-react';
import { SAMPLE_URLS } from '../mockData';
import { parseYouTubeUrl } from '../lib/youtube';
import { useAuth } from '../lib/auth-context';
import { useSession } from '../lib/session-context';

interface HeroProps {
  onProcessUrl: (url: string) => void;
}

export const Hero = ({ onProcessUrl }: HeroProps) => {
  const { user } = useAuth();
  const { draftUrl, setDraftUrl, jobs } = useSession();
  const [selectedSample, setSelectedSample] = useState<string | null>(null);
  const [inputError, setInputError] = useState('');

  const activeSessionJob =
    jobs.find((j) => j.status === 'QUEUED' || j.status === 'PROCESSING') ||
    jobs.find((j) => j.status === 'DONE');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYouTubeUrl(draftUrl);
    if (!parsed) {
      setInputError('Please enter a valid YouTube video URL or video ID (e.g. youtube.com/watch?v=...).');
      return;
    }
    setInputError('');
    setDraftUrl(parsed.canonicalUrl);
    onProcessUrl(parsed.canonicalUrl);
  };

  const handleSelectSample = (sampleUrl: string, name: string) => {
    setDraftUrl(sampleUrl);
    setSelectedSample(name);
    setInputError('');
    onProcessUrl(sampleUrl);
  };

  return (
    <section className="relative pt-14 pb-20 md:pt-24 md:pb-32 bg-app-bg overflow-hidden">
      {/* Ambient radial spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-140px] left-1/2 -translate-x-1/2 w-[820px] h-[440px] rounded-full opacity-20 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at center, var(--ui-accent) 0%, transparent 70%)',
        }}
      />

      {/* Background Side Fading Grid Gallery */}
      <div className="absolute inset-y-0 left-0 w-1/4 pointer-events-none opacity-25 z-0 hidden lg:block overflow-hidden">
        <div className="hero-side-fade-left absolute inset-0 z-10" />
        <div className="space-y-4 -rotate-6 scale-95 translate-x-[-20%]">
          <div className="w-56 h-72 rounded-2xl bg-app-surface border border-app-border p-4 flex flex-col justify-between shadow-2xl">
            <div className="w-full h-40 rounded-xl bg-app-raised overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1579202673506-ca3ce28943ef?auto=format&fit=crop&w=300&q=80"
                alt="Short preview"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="h-4 bg-app-raised rounded w-3/4" />
            <div className="h-3 bg-app-raised/60 rounded w-1/2" />
          </div>
          <div className="w-56 h-72 rounded-2xl bg-app-surface border border-app-border p-4 flex flex-col justify-between shadow-2xl">
            <div className="w-full h-40 rounded-xl bg-app-raised overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80"
                alt="Short preview"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="h-4 bg-app-raised rounded w-4/5" />
          </div>
        </div>
      </div>

      <div className="absolute inset-y-0 right-0 w-1/4 pointer-events-none opacity-25 z-0 hidden lg:block overflow-hidden">
        <div className="hero-side-fade-right absolute inset-0 z-10" />
        <div className="space-y-4 rotate-6 scale-95 translate-x-[20%]">
          <div className="w-56 h-72 rounded-2xl bg-app-surface border border-app-border p-4 flex flex-col justify-between shadow-2xl">
            <div className="w-full h-40 rounded-xl bg-app-raised overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80"
                alt="Short preview"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="h-4 bg-app-raised rounded w-2/3" />
          </div>
          <div className="w-56 h-72 rounded-2xl bg-app-surface border border-app-border p-4 flex flex-col justify-between shadow-2xl">
            <div className="w-full h-40 rounded-xl bg-app-raised overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80"
                alt="Short preview"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="h-4 bg-app-raised rounded w-3/4" />
          </div>
        </div>
      </div>

      {/* Main Center Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 relative z-10 text-center">
        {/* Product Capability Pill */}
        <div className="inline-flex flex-wrap items-center justify-center gap-2.5 px-4 py-1.5 rounded-full bg-app-surface/90 border border-app-border mb-8 text-xs text-app-muted font-sans shadow-sm backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5 text-app-accent font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Whisper + Gemini AI
          </span>
          <span className="text-app-border-strong">•</span>
          <span>1080p MP4 Export</span>
          <span className="text-app-border-strong">•</span>
          <span className="px-2 py-0.5 rounded-full bg-app-accent/15 text-app-accent font-semibold border border-app-accent/30 font-mono text-[11px]">
            One-Time License
          </span>
        </div>

        {/* H1 Headline */}
        <h1 className="text-4xl sm:text-6xl lg:text-[4.25rem] font-extrabold text-app-text font-display tracking-tight leading-[1.06] max-w-3xl mx-auto mb-6">
          Turn long YouTube videos into{' '}
          <span className="text-app-accent">viral short clips</span>
        </h1>

        {/* Subhead */}
        <p className="text-base sm:text-xl text-app-muted font-normal leading-relaxed max-w-2xl mx-auto mb-10">
          Paste any YouTube link. Shortify transcribes every word with Whisper, ranks the highest-retention hooks with Gemini AI, and cuts ready-to-post MP4 clips automatically.
        </p>

        {/* Primary Command Bar */}
        <div className="max-w-2xl mx-auto mb-6">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 p-2 rounded-2xl bg-app-surface border border-app-border shadow-xl focus-within:border-app-accent/70 transition-colors"
          >
            <div className="relative flex-1">
              <input
                type="url"
                aria-label="YouTube video URL"
                value={draftUrl}
                onChange={(e) => {
                  setDraftUrl(e.target.value);
                  if (inputError) setInputError('');
                }}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full pl-4 pr-11 py-3 bg-app-inset sm:bg-transparent rounded-xl text-xs sm:text-sm text-app-text placeholder-app-subtle focus:outline-none font-mono"
              />
              <button
                type="submit"
                aria-label="Submit YouTube URL"
                className="sm:hidden absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-app-raised border border-app-border text-app-text flex items-center justify-center"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>

            <button
              type="submit"
              className="btn-nord-cyan px-6 py-3 rounded-xl text-sm font-bold shrink-0 font-display cursor-pointer flex items-center justify-center gap-2 shadow-lg"
            >
              <Sparkles className="w-4 h-4" />
              Generate Clips
            </button>
          </form>

          {inputError && (
            <p role="alert" className="mt-2.5 text-xs font-mono text-red-400">
              {inputError}
            </p>
          )}

          {!user && (
            <p className="mt-2.5 text-xs font-mono text-app-muted">
              Free account required to process videos —{' '}
              <Link to="/signin" className="text-app-accent hover:underline font-semibold">
                Sign in
              </Link>{' '}
              or{' '}
              <Link to="/signup" className="text-app-accent hover:underline font-semibold">
                Create account
              </Link>{' '}
              (3 free clips included).
            </p>
          )}

          {user && activeSessionJob && (
            <div className="mt-3 flex justify-center">
              <Link
                to={`/url?video=${encodeURIComponent(activeSessionJob.videoUrl)}&job=${encodeURIComponent(activeSessionJob.jobId)}`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-app-surface/90 border border-app-accent/35 text-xs font-mono text-app-text hover:border-app-accent transition-colors shadow-sm"
              >
                <Activity
                  className={`w-3.5 h-3.5 text-app-accent ${
                    activeSessionJob.status === 'QUEUED' || activeSessionJob.status === 'PROCESSING'
                      ? 'animate-pulse'
                      : ''
                  }`}
                />
                <span>
                  {activeSessionJob.status === 'DONE'
                    ? `Ready: ${activeSessionJob.title || activeSessionJob.videoId || 'Video clips'}`
                    : `In progress (${activeSessionJob.progress}%): ${activeSessionJob.message}`}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-app-accent" />
              </Link>
            </div>
          )}
        </div>

        {/* Sample Demos */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-sans text-app-muted mb-12">
          <span className="text-app-subtle mr-1 flex items-center gap-1 font-mono">
            <Flame className="w-3.5 h-3.5 text-amber-400" /> Try a sample:
          </span>
          {SAMPLE_URLS.map((sample) => (
            <button
              key={sample.name}
              type="button"
              onClick={() => handleSelectSample(sample.url, sample.name)}
              className={`px-3 py-1.5 rounded-xl border text-xs transition-all flex items-center gap-1.5 cursor-pointer ${
                selectedSample === sample.name
                  ? 'bg-app-raised border-app-accent text-app-accent font-medium'
                  : 'bg-app-surface border-app-border text-app-muted hover:border-app-border-strong hover:text-app-text'
              }`}
            >
              <Play className="w-3 h-3 text-app-accent" />
              {sample.name}
            </button>
          ))}
        </div>

        {/* Trust / Capability Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto text-left">
          {[
            { icon: Globe, label: '50+ Languages', sub: 'Whisper transcription' },
            { icon: Zap, label: 'Score-Ranked', sub: 'Gemini hook analysis' },
            { icon: CheckCircle2, label: 'MP4 Ready', sub: 'Fast FFmpeg rendering' },
            { icon: ShieldCheck, label: 'Pay Once', sub: 'No recurring trap' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-xl bg-app-surface/70 border border-app-border px-3.5 py-2.5 flex items-center gap-2.5"
              >
                <Icon className="w-4 h-4 text-app-accent shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-app-text truncate">{item.label}</div>
                  <div className="text-[11px] text-app-subtle truncate">{item.sub}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
