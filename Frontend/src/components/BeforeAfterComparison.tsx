import { useState } from 'react';
import { Sliders, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';

export const BeforeAfterComparison = () => {
  const [sliderPosition, setSliderPosition] = useState(50);

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-app-border">
      <div className="text-center max-w-3xl mx-auto mb-14">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-app-raised border border-app-border text-app-accent text-xs font-mono font-bold uppercase tracking-wider mb-4">
          <Sliders className="w-3.5 h-3.5" /> High-Retention Transformation
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-app-text font-display tracking-tight">
          Raw Long Videos vs. Shortify AI Clips
        </h2>
        <p className="text-app-muted text-base sm:text-lg mt-3">
          Drag the slider to compare hours of manual scrubbing against Shortify&apos;s automated highlight pipeline.
        </p>
      </div>

      <div className="max-w-4xl mx-auto">
        <div className="relative rounded-3xl border border-app-border overflow-hidden bg-app-surface shadow-2xl aspect-[16/10] sm:aspect-[21/9] select-none">
          {/* BEFORE Layer */}
          <div className="absolute inset-0 bg-app-surface flex flex-col items-center justify-center p-6 text-center">
            <div className="max-w-md space-y-4">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-red-500/10 text-red-400 text-xs font-mono font-bold border border-red-500/20">
                <AlertCircle className="w-3.5 h-3.5" /> BEFORE: Manual Workflow
              </span>
              <h4 className="text-xl sm:text-2xl font-bold text-app-muted font-display">
                1-Hour Uncut Recording
              </h4>
              <ul className="text-xs sm:text-sm text-app-muted space-y-2 text-left font-mono">
                <li className="flex items-center gap-2">❌ Hours scrubbing timelines for highlights</li>
                <li className="flex items-center gap-2">❌ Manual timestamping &amp; cutting in editors</li>
                <li className="flex items-center gap-2">❌ Guessing which hooks hold viewer attention</li>
              </ul>
            </div>
          </div>

          {/* AFTER Layer */}
          <div
            className="absolute inset-y-0 right-0 bg-app-raised border-l-2 border-app-accent flex flex-col items-center justify-center p-6 text-center transition-all duration-75 overflow-hidden"
            style={{ width: `${100 - sliderPosition}%` }}
          >
            <div className="max-w-md space-y-4 min-w-[260px]">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-app-accent/15 text-app-accent text-xs font-mono font-bold border border-app-accent/30">
                <CheckCircle2 className="w-3.5 h-3.5 text-app-accent" /> AFTER: Shortify AI Output
              </span>
              <h4 className="text-xl sm:text-2xl font-bold text-app-text font-display">
                Top 5 Score-Ranked MP4 Clips
              </h4>
              <ul className="text-xs sm:text-sm text-app-text space-y-2 text-left font-mono">
                <li className="flex items-center gap-2">⚡ Whisper timestamped speech analysis</li>
                <li className="flex items-center gap-2">⚡ Gemini hook scoring out of 100</li>
                <li className="flex items-center gap-2">⚡ Ready-to-download 1080p MP4 clips</li>
              </ul>
            </div>
          </div>

          {/* Handle */}
          <div
            className="absolute inset-y-0 w-1 bg-app-accent cursor-ew-resize z-30 shadow-[0_0_15px_rgba(139,234,216,0.75)]"
            style={{ left: `${sliderPosition}%` }}
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-app-accent text-black flex items-center justify-center shadow-xl border-2 border-white">
              <Sliders className="w-4 h-4" />
            </div>
          </div>

          <input
            type="range"
            aria-label="Compare before and after"
            min="0"
            max="100"
            value={sliderPosition}
            onChange={(e) => setSliderPosition(Number(e.target.value))}
            className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-40"
          />
        </div>

        <div className="text-center mt-3 text-xs font-mono text-app-subtle flex items-center justify-center gap-1">
          <ArrowRight className="w-3 h-3 text-app-accent" /> Drag slider left or right to compare workflows
        </div>
      </div>
    </section>
  );
};
