import { Terminal, Cpu, Scissors, FileText, Globe, Download, Layers, Check } from 'lucide-react';

const FEATURES = [
  {
    icon: Terminal,
    tag: 'TRANSCRIPTION ENGINE',
    title: 'Faster-Whisper Speech Engine',
    description:
      'Generates timestamped segments across 50+ languages so every spoken insight maps cleanly to exact start and end frames.',
    badge: '50+ Languages',
  },
  {
    icon: Cpu,
    tag: 'HOOK DETECTION',
    title: 'Gemini AI Virality Scoring',
    description:
      'Compresses long transcripts into smart chunks and scores every segment with Gemini to surface top high-retention moments.',
    badge: 'Ranked Top 5',
  },
  {
    icon: Scissors,
    tag: 'VIDEO RENDERING',
    title: 'Fast FFmpeg MP4 Cutting',
    description:
      'Cuts clean H.264 + AAC clips with fast-start streaming metadata so every generated short plays smoothly in browser and mobile.',
    badge: '1080p MP4',
  },
  {
    icon: FileText,
    tag: 'SEARCHABLE SCRIPT',
    title: 'Full Interactive Transcript',
    description:
      'Inspect the complete timestamped transcript alongside each clip to verify context, quotes, and key moments instantly.',
    badge: 'Time-Synced',
  },
  {
    icon: Globe,
    tag: 'CLOUD READY',
    title: 'Works Anywhere Worldwide',
    description:
      'Async job pipeline with cold-start recovery and isolated per-job storage so multiple creators can process videos concurrently.',
    badge: 'Async Queue',
  },
  {
    icon: Download,
    tag: 'INSTANT DELIVERY',
    title: '1-Click Direct MP4 Download',
    description:
      'Preview clips right in the studio player and download clean MP4 files ready for YouTube Shorts, Reels, and TikTok.',
    badge: 'Direct Export',
  },
];

export const FeatureGrid = () => {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-app-border" id="features">
      <div className="text-center max-w-3xl mx-auto mb-16">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-app-raised border border-app-border text-app-accent text-xs font-mono font-bold uppercase tracking-wider mb-4">
          <Layers className="w-3.5 h-3.5" /> Full Feature Suite
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-app-text font-display tracking-tight">
          Engineered for Maximum Content Leverage
        </h2>
        <p className="text-app-muted text-base sm:text-lg mt-3">
          Shortify combines Whisper, Google Gemini, and FFmpeg into one streamlined pipeline built for modern creators.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <div
              key={feature.title}
              className="nord-card p-6 lg:p-8 flex flex-col justify-between border border-app-border hover:border-app-accent/40 transition-all group"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="w-10 h-10 rounded-xl bg-app-raised border border-app-border flex items-center justify-center text-app-accent group-hover:scale-105 transition-transform">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-app-raised border border-app-border text-[10px] font-mono font-bold text-app-muted">
                    {feature.badge}
                  </span>
                </div>

                <span className="text-[10px] font-mono font-bold tracking-widest text-app-subtle uppercase block mb-1">
                  {feature.tag}
                </span>

                <h3 className="text-xl font-bold font-display text-app-text mb-3">
                  {feature.title}
                </h3>

                <p className="text-app-muted text-sm leading-relaxed font-sans">
                  {feature.description}
                </p>
              </div>

              <div className="pt-6 mt-6 border-t border-app-border flex items-center gap-2 text-xs font-mono text-app-muted">
                <Check className="w-4 h-4 text-app-accent" /> Built into Pipeline
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
