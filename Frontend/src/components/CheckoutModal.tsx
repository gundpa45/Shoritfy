import React, { useState } from 'react';
import { X, ShieldCheck, Zap, Sparkles, CheckCircle2, Mail } from 'lucide-react';
import confetti from 'canvas-confetti';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  planName: string;
  price: string;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose, planName, price }) => {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    setEmailError('');
    setIsSuccess(true);
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.55 },
      });
    } catch {
      // silent
    }
  };

  const handleClose = () => {
    setIsSuccess(false);
    setEmailError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-modal-title"
        className="nord-card rounded-3xl p-6 sm:p-8 max-w-md w-full border border-app-border shadow-2xl relative"
      >
        <button
          onClick={handleClose}
          aria-label="Close modal"
          className="absolute top-5 right-5 p-2 rounded-full bg-app-raised text-app-muted hover:text-app-text border border-app-border transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {!isSuccess ? (
          <div>
            <div className="flex items-center gap-2 text-app-accent font-mono text-xs font-bold uppercase tracking-wider mb-2">
              <Zap className="w-4 h-4" /> One-Time License Checkout
            </div>

            <h3 id="checkout-modal-title" className="text-2xl font-extrabold font-display text-app-text mb-1">
              {planName}
            </h3>
            <p className="text-app-muted text-xs font-mono mb-5">
              One-time total: <strong className="text-app-accent font-bold text-sm">{price}</strong> — no recurring billing.
            </p>

            <div className="mb-5 rounded-xl bg-app-raised border border-app-border p-3.5 text-xs text-app-muted leading-relaxed">
              <strong className="text-app-text block mb-1">Hosted Payment Integration Next</strong>
              For your security, Shortify never collects raw card numbers directly. Hosted Stripe / Razorpay checkout will redirect securely once billing is connected in Phase 3.
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="checkout-email" className="block text-xs font-mono font-semibold text-app-muted mb-1.5">
                  License Delivery Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-app-subtle absolute left-3.5 top-3.5" />
                  <input
                    id="checkout-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError('');
                    }}
                    placeholder="creator@channel.com"
                    className="w-full pl-10 pr-4 py-3 bg-app-inset border border-app-border rounded-xl text-sm text-app-text focus:outline-none focus:border-app-accent font-mono"
                  />
                </div>
                {emailError && (
                  <p role="alert" className="mt-1.5 text-xs font-mono text-red-400">
                    {emailError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="btn-nord-cyan w-full py-3.5 rounded-xl text-sm font-extrabold shadow-lg font-display cursor-pointer flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Reserve {planName}
              </button>
            </form>

            <div className="mt-4 pt-4 border-t border-app-border flex items-center justify-center gap-2 text-[11px] font-mono text-app-muted">
              <ShieldCheck className="w-4 h-4 text-app-accent" /> 14-day money-back guarantee • Secure hosted checkout
            </div>
          </div>
        ) : (
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-app-accent/20 border border-app-accent/40 text-app-accent flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-extrabold font-display text-app-text mb-2">Reservation Noted!</h3>
            <p className="text-sm font-mono text-app-muted mb-6">
              We recorded <strong className="text-app-text">{email}</strong> for the{' '}
              <strong className="text-app-accent">{planName}</strong> ({price}) preview. Live payment processing will open once Stripe/Razorpay is connected.
            </p>
            <button
              onClick={handleClose}
              className="btn-nord-cyan w-full py-3 rounded-xl font-bold text-sm font-display cursor-pointer"
            >
              Back to Shortify
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
