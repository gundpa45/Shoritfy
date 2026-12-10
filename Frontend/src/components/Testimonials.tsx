import { Flame, Quote } from 'lucide-react';

const TESTIMONIALS = [
  {
    name: 'David Vance',
    role: 'Host, The FutureTech Podcast (450K Subs)',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    metric: '12 Clips Per Episode',
    quote: 'Shortify turned our 2-hour long interviews into ranked short highlights automatically. We publish across Shorts and Reels in a fraction of the time.',
  },
  {
    name: 'Elena Rostova',
    role: 'Head of Growth, ScaleMedia Agency',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
    metric: 'Saved 30 Hrs / Week',
    quote: 'The Gemini hook score picks the exact moments that hold viewer attention past the first 30 seconds. A huge workflow upgrade for client podcasts.',
  },
  {
    name: 'Marcus Chen',
    role: 'Creator, Business Unlocked (1.2M Followers)',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    metric: 'One-Time License ROI',
    quote: 'Paying once instead of another $40/month subscription made Shortify an instant yes. It pays for itself on your very first video.',
  },
];

export const Testimonials = () => {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-app-border/80">
      <div className="text-center max-w-3xl mx-auto mb-14">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-mono font-bold uppercase tracking-wider mb-4">
          <Flame className="w-3.5 h-3.5" /> Creator Stories
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-app-text font-display tracking-tight">
          Built for <span className="text-amber-400">Creators &amp; Studios</span>
        </h2>
        <p className="text-app-muted text-base sm:text-lg mt-3">
          See how podcasters, educators, and content teams turn long recordings into crisp short highlights.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {TESTIMONIALS.map((item) => (
          <div
            key={item.name}
            className="nord-card rounded-3xl p-6 lg:p-8 flex flex-col justify-between border border-app-border hover:border-amber-500/40 transition-all duration-300 relative"
          >
            <Quote className="absolute top-6 right-6 w-8 h-8 text-app-border pointer-events-none" />

            <div>
              <div className="inline-block px-3 py-1 rounded-full bg-amber-500/15 text-amber-400 text-xs font-mono font-bold border border-amber-500/30 mb-4">
                {item.metric}
              </div>

              <p className="text-app-muted text-sm leading-relaxed font-sans mb-6 italic">
                &ldquo;{item.quote}&rdquo;
              </p>
            </div>

            <div className="flex items-center gap-3 pt-4 border-t border-app-border">
              <img
                src={item.avatar}
                alt={item.name}
                className="w-11 h-11 rounded-full object-cover border border-amber-400/50"
              />
              <div>
                <h4 className="text-sm font-bold text-app-text font-display">{item.name}</h4>
                <p className="text-xs text-app-muted font-mono">{item.role}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
