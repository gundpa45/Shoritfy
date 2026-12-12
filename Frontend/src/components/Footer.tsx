import { Link } from 'react-router-dom';
import { Zap, ShieldCheck, Lock } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="border-t border-app-border bg-app-bg py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-app-raised border border-app-border flex items-center justify-center text-app-accent">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <span className="text-base font-extrabold text-app-text font-display">Shortify.ai</span>
            <span className="block text-[10px] font-mono text-app-subtle uppercase tracking-widest">
              AI Video Clipping Studio
            </span>
          </div>
        </div>

        {/* Navigation & Legal */}
        <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-mono text-app-muted">
          <Link to="/#features" className="hover:text-app-text transition-colors">Features</Link>
          <Link to="/#pricing" className="hover:text-app-text transition-colors">Pricing</Link>
          <Link to="/studio" className="hover:text-app-text transition-colors">Creator Studio</Link>
          <Link to="/terms" className="hover:text-app-text transition-colors">Terms</Link>
          <Link to="/privacy" className="hover:text-app-text transition-colors">Privacy</Link>
          <Link to="/refunds" className="hover:text-app-text transition-colors">Refunds</Link>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-app-accent" /> Whisper + Gemini AI
          </span>
          <span className="flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-app-muted" /> TLS Encrypted
          </span>
        </div>

        {/* Copyright */}
        <div className="text-xs font-mono text-app-subtle flex items-center gap-1">
          © {new Date().getFullYear()} Shortify. All rights reserved.
        </div>
      </div>
    </footer>
  );
};
