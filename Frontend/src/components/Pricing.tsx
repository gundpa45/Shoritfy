import { Check, Zap, ShieldCheck } from 'lucide-react';

interface PricingProps {
  onSelectPlan: (planName: string, price: string) => void;
}

export const Pricing = ({ onSelectPlan }: PricingProps) => {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-app-border" id="pricing">
      <div className="text-center max-w-3xl mx-auto mb-14">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-app-raised border border-app-border text-app-accent text-xs font-mono font-bold uppercase tracking-wider mb-4">
          <Zap className="w-3.5 h-3.5" /> Simple One-Time Pricing
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-app-text font-display tracking-tight">
          Pay Once. Clip Forever.
        </h2>
        <p className="text-app-muted text-base sm:text-lg mt-3">
          No recurring monthly subscriptions. Start free, or unlock lifetime access with a single one-time license.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch max-w-6xl mx-auto">
        {/* Free Tier */}
        <div className="nord-card p-8 border border-app-border flex flex-col justify-between bg-app-surface">
          <div>
            <h3 className="text-xl font-bold font-display text-app-text mb-2">Starter Demo</h3>
            <p className="text-xs text-app-muted font-mono mb-6">Test Shortify on your own YouTube videos.</p>
            <div className="flex items-baseline gap-1.5 mb-6">
              <span className="text-4xl font-extrabold text-app-text font-display">$0</span>
              <span className="text-xs text-app-muted font-mono">free preview</span>
            </div>

            <ul className="space-y-3 text-xs font-sans text-app-muted mb-8">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Up to 3 test videos included
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Whisper Speech Transcription
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Gemini AI Hook Scoring
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Direct MP4 Clip Downloads
              </li>
            </ul>
          </div>

          <button
            onClick={() => onSelectPlan('Starter Demo', '$0')}
            className="btn-nord-dark w-full py-3 text-xs font-bold transition-all cursor-pointer font-display"
          >
            Start Free
          </button>
        </div>

        {/* Creator Lifetime */}
        <div className="nord-card p-8 border-2 border-app-accent flex flex-col justify-between relative bg-app-surface shadow-2xl lg:scale-[1.02]">
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-app-accent text-black font-extrabold text-[10px] font-mono tracking-wider uppercase whitespace-nowrap">
            Best Value · One-Time
          </div>

          <div>
            <h3 className="text-xl font-bold font-display text-app-text mb-2">Creator Lifetime</h3>
            <p className="text-xs text-app-muted font-mono mb-6">Full creator license with zero monthly fees.</p>
            <div className="flex items-baseline gap-2 mb-6">
              <span className="text-4xl font-extrabold text-app-accent font-display">$49</span>
              <span className="text-xs text-app-muted font-mono">one-time payment</span>
            </div>

            <ul className="space-y-3 text-xs font-sans text-app-text mb-8">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Lifetime Creator License (No Subscriptions)
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Up to 1080p Full-HD MP4 Rendering
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Top 5 Ranked Viral Moments per Video
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Full Time-Synced Transcript Export
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> All Future v1.x Updates Included
              </li>
            </ul>
          </div>

          <button
            onClick={() => onSelectPlan('Creator Lifetime', '$49 one-time')}
            className="btn-nord-cyan w-full py-3.5 text-sm font-extrabold cursor-pointer font-display"
          >
            Get Lifetime Access — $49
          </button>
        </div>

        {/* Studio Agency Lifetime */}
        <div className="nord-card p-8 border border-app-border flex flex-col justify-between bg-app-surface">
          <div>
            <h3 className="text-xl font-bold font-display text-app-text mb-2">Studio Agency</h3>
            <p className="text-xs text-app-muted font-mono mb-6">Commercial rights for agencies &amp; teams.</p>
            <div className="flex items-baseline gap-2 mb-6">
              <span className="text-4xl font-extrabold text-app-text font-display">$149</span>
              <span className="text-xs text-app-muted font-mono">one-time payment</span>
            </div>

            <ul className="space-y-3 text-xs font-sans text-app-muted mb-8">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Everything in Creator Lifetime
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> 5 Team Member Seats Included
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Commercial Client Delivery Rights
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Priority Cloud Processing Queue
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-app-accent shrink-0" /> Priority Email &amp; Setup Support
              </li>
            </ul>
          </div>

          <button
            onClick={() => onSelectPlan('Studio Agency', '$149 one-time')}
            className="btn-nord-dark w-full py-3 text-xs font-bold transition-all cursor-pointer font-display"
          >
            Get Agency License — $149
          </button>
        </div>
      </div>

      <div className="mt-8 flex items-center justify-center gap-2 text-xs font-mono text-app-subtle">
        <ShieldCheck className="w-4 h-4 text-app-accent" /> 14-day money-back guarantee • Free Sandbox checkout &amp; instant license delivery active
      </div>
    </section>
  );
};
