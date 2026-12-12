import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  ShieldCheck,
  Zap,
  Sparkles,
  CheckCircle2,
  Mail,
  KeyRound,
  Copy,
  Check,
  CreditCard,
  AlertTriangle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { API_URL } from '../lib/api';
import { useAuth } from '../lib/auth-context';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  planName: string;
  price: string;
}

interface PendingSandboxOrder {
  orderId: string;
  planLabel: string;
  priceDisplay: string;
  email: string;
}

type RazorpayWindow = Window & {
  Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
};

function loadRazorpayCheckoutScript(): Promise<void> {
  if ((window as RazorpayWindow).Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load Razorpay Checkout script.'));
    document.body.appendChild(script);
  });
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose, planName, price }) => {
  const navigate = useNavigate();
  const { user, token, refreshUser } = useAuth();

  const [email, setEmail] = useState(user?.email || '');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sandboxOrder, setSandboxOrder] = useState<PendingSandboxOrder | null>(null);
  const [issuedLicense, setIssuedLicense] = useState<string>('');
  const [completedOrderId, setCompletedOrderId] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const [showRedeemTab, setShowRedeemTab] = useState(false);
  const [redeemKey, setRedeemKey] = useState('');

  useEffect(() => {
    if (user?.email && !email) {
      setEmail(user.email);
    }
  }, [user?.email, email]);

  if (!isOpen) return null;

  const isFreePlan =
    planName.toUpperCase().includes('STARTER') ||
    planName.toUpperCase().includes('FREE') ||
    price.trim() === '$0';

  const resetModalState = () => {
    setErrorMsg('');
    setSubmitting(false);
    setSandboxOrder(null);
    setIssuedLicense('');
    setCompletedOrderId('');
    setCopied(false);
    setShowRedeemTab(false);
    setRedeemKey('');
  };

  const handleClose = () => {
    resetModalState();
    onClose();
  };

  const celebrateSuccess = () => {
    try {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.55 } });
    } catch {
      // silent
    }
  };

  const handleStartCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isFreePlan) {
      handleClose();
      navigate(user ? '/studio' : '/signup?redirect=%2Fstudio');
      return;
    }

    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorMsg('Please enter a valid license delivery email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/v1/billing/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ plan: planName, email: trimmed }),
      });

      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        throw new Error(body?.error || `Could not start checkout (${res.status})`);
      }

      if (body.mode === 'stripe' && body.checkoutUrl) {
        window.location.href = String(body.checkoutUrl);
        return;
      }

      if (body.mode === 'sandbox') {
        setSandboxOrder({
          orderId: String(body.orderId),
          planLabel: body.plan?.label || planName,
          priceDisplay: body.plan?.priceDisplay || price,
          email: trimmed,
        });
        return;
      }

      if (body.mode === 'razorpay') {
        await loadRazorpayCheckoutScript();
        const RazorpayCtor = (window as RazorpayWindow).Razorpay;
        if (!RazorpayCtor) {
          throw new Error('Razorpay Checkout failed to initialize.');
        }

        const rzp = new RazorpayCtor({
          key: String(body.keyId),
          amount: Number(body.amount),
          currency: String(body.currency || 'INR'),
          name: 'Shortify',
          description: body.plan?.label || planName,
          order_id: String(body.razorpayOrderId),
          prefill: { email: trimmed },
          theme: { color: '#8BEAD8' },
          handler: async (response: {
            razorpay_order_id?: string;
            razorpay_payment_id?: string;
            razorpay_signature?: string;
          }) => {
            try {
              const confirmRes = await fetch(`${API_URL}/api/v1/billing/confirm`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderId: String(body.orderId),
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                }),
              });
              const confirmBody = await confirmRes.json().catch(() => null);
              if (!confirmRes.ok || !confirmBody?.success) {
                throw new Error(confirmBody?.error || 'Could not confirm Razorpay payment.');
              }
              setIssuedLicense(String(confirmBody.licenseKey || ''));
              setCompletedOrderId(String(body.orderId));
              await refreshUser();
              celebrateSuccess();
            } catch (confirmErr) {
              setErrorMsg(
                confirmErr instanceof Error ? confirmErr.message : 'Payment confirmation failed.',
              );
            }
          },
        });
        rzp.open();
        return;
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteSandbox = async (outcome: 'succeed' | 'fail') => {
    if (!sandboxOrder) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/v1/billing/sandbox/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ orderId: sandboxOrder.orderId, outcome }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        throw new Error(body?.error || 'Sandbox checkout declined.');
      }

      setIssuedLicense(String(body.licenseKey || ''));
      setCompletedOrderId(sandboxOrder.orderId);
      setSandboxOrder(null);
      await refreshUser();
      celebrateSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not complete sandbox payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRedeemKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!token) {
      setErrorMsg('Please sign in first to activate a license key on your account.');
      return;
    }
    const clean = redeemKey.trim().toUpperCase();
    if (!clean) {
      setErrorMsg('Enter a valid SHRT-... license key.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/v1/billing/redeem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ licenseKey: clean }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        throw new Error(body?.error || 'Could not redeem license key.');
      }

      setIssuedLicense(String(body.licenseKey || clean));
      setCompletedOrderId(String(body.orderId || 'ACTIVATED'));
      setShowRedeemTab(false);
      await refreshUser();
      celebrateSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid license key.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyLicense = async () => {
    if (!issuedLicense) return;
    try {
      await navigator.clipboard.writeText(issuedLicense);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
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

        {issuedLicense ? (
          <div className="text-center py-4">
            <div className="w-16 h-16 rounded-full bg-app-accent/20 border border-app-accent/40 text-app-accent flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 id="checkout-modal-title" className="text-2xl font-extrabold font-display text-app-text mb-2">
              License Activated!
            </h3>
            <p className="text-xs font-mono text-app-muted mb-4">
              Your <strong className="text-app-accent">{planName}</strong> license is ready
              {user ? ` and linked to ${user.email}.` : ' — sign up with this email anytime to auto-sync.'}
            </p>

            <div className="mb-5 p-4 rounded-2xl bg-app-inset border border-app-accent/35 text-left">
              <div className="text-[10px] font-mono uppercase tracking-wider text-app-subtle mb-1">
                One-Time License Key · Receipt #{completedOrderId.slice(0, 10)}
              </div>
              <div className="flex items-center justify-between gap-2">
                <code className="text-xs sm:text-sm font-mono font-bold text-app-accent break-all">
                  {issuedLicense}
                </code>
                <button
                  type="button"
                  onClick={() => void copyLicense()}
                  className="p-2 rounded-lg bg-app-surface border border-app-border text-app-muted hover:text-app-text cursor-pointer shrink-0"
                  aria-label="Copy license key"
                >
                  {copied ? <Check className="w-4 h-4 text-app-accent" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => {
                  handleClose();
                  navigate('/studio');
                }}
                className="btn-nord-cyan w-full py-3 rounded-xl font-bold text-sm font-display cursor-pointer"
              >
                Open Creator Studio →
              </button>
              {!user && (
                <button
                  onClick={() => {
                    handleClose();
                    navigate('/signup?redirect=%2Fstudio');
                  }}
                  className="btn-nord-dark w-full py-2.5 rounded-xl font-semibold text-xs font-mono cursor-pointer"
                >
                  Create Account to Sync Projects
                </button>
              )}
            </div>
          </div>
        ) : sandboxOrder ? (
          <div>
            <div className="flex items-center gap-2 text-app-accent font-mono text-xs font-bold uppercase tracking-wider mb-2">
              <CreditCard className="w-4 h-4" /> Free Sandbox Test Checkout ($0)
            </div>
            <h3 id="checkout-modal-title" className="text-xl font-extrabold font-display text-app-text mb-1">
              {sandboxOrder.planLabel}
            </h3>
            <p className="text-xs font-mono text-app-muted mb-4">
              Order <strong className="text-app-text">{sandboxOrder.orderId}</strong> for{' '}
              <strong className="text-app-text">{sandboxOrder.email}</strong> ({sandboxOrder.priceDisplay})
            </p>

            <div className="mb-5 rounded-xl bg-app-raised border border-app-accent/30 p-3.5 text-xs text-app-muted leading-relaxed">
              <strong className="text-app-accent block mb-1">Test Mode Active ($0 Real Charge)</strong>
              No payment gateway fees or card required. Authorizing below executes the real database order, issues a unique `SHRT-` license key, and upgrades your quota immediately.
            </div>

            {errorMsg && (
              <p role="alert" className="mb-4 text-xs font-mono text-red-400 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" /> {errorMsg}
              </p>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCompleteSandbox('succeed')}
                className="btn-nord-cyan w-full py-3.5 rounded-xl text-sm font-extrabold font-display cursor-pointer flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                {submitting ? 'Issuing license…' : 'Authorize Test Payment ($0)'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCompleteSandbox('fail')}
                className="btn-nord-dark w-full py-2.5 rounded-xl text-xs font-mono cursor-pointer text-app-muted"
              >
                Simulate Card Decline
              </button>
            </div>
          </div>
        ) : showRedeemTab ? (
          <div>
            <div className="flex items-center gap-2 text-app-accent font-mono text-xs font-bold uppercase tracking-wider mb-2">
              <KeyRound className="w-4 h-4" /> Activate Existing License
            </div>
            <h3 id="checkout-modal-title" className="text-2xl font-extrabold font-display text-app-text mb-1">
              Redeem License Key
            </h3>
            <p className="text-xs font-mono text-app-muted mb-5">
              Enter your `SHRT-...` license key to upgrade your account immediately.
            </p>

            <form onSubmit={handleRedeemKey} noValidate className="space-y-4">
              <div>
                <label htmlFor="redeem-key-input" className="block text-xs font-mono font-semibold text-app-muted mb-1.5">
                  License Key
                </label>
                <input
                  id="redeem-key-input"
                  type="text"
                  value={redeemKey}
                  onChange={(e) => {
                    setRedeemKey(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="SHRT-CRTR-XXXX-XXXX-XXXX"
                  className="w-full px-4 py-3 bg-app-inset border border-app-border rounded-xl text-sm text-app-text focus:outline-none focus:border-app-accent font-mono uppercase"
                />
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs font-mono text-red-400">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-nord-cyan w-full py-3.5 rounded-xl text-sm font-extrabold font-display cursor-pointer"
              >
                {submitting ? 'Activating…' : 'Activate License Key'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setShowRedeemTab(false);
                }}
                className="w-full text-center text-xs font-mono text-app-muted hover:text-app-text cursor-pointer"
              >
                ← Back to checkout
              </button>
            </form>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2 text-app-accent font-mono text-xs font-bold uppercase tracking-wider mb-2">
              <Zap className="w-4 h-4" /> {isFreePlan ? 'Free Preview Plan' : 'One-Time License Checkout'}
            </div>

            <h3 id="checkout-modal-title" className="text-2xl font-extrabold font-display text-app-text mb-1">
              {planName}
            </h3>
            <p className="text-app-muted text-xs font-mono mb-5">
              {isFreePlan ? (
                <>Includes <strong className="text-app-accent font-bold">3 free test videos</strong> with no card required.</>
              ) : (
                <>
                  One-time total: <strong className="text-app-accent font-bold text-sm">{price}</strong> — no recurring billing.
                </>
              )}
            </p>

            {!isFreePlan && (
              <div className="mb-5 rounded-xl bg-app-raised border border-app-border p-3.5 text-xs text-app-muted leading-relaxed">
                <strong className="text-app-text block mb-1">Zero-Cost Sandbox + Hosted Stripe/Razorpay Ready</strong>
                Runs in free Sandbox test mode with zero fees today; switching to live payments only requires setting `STRIPE_SECRET_KEY` or `RAZORPAY_KEY_ID` on the server.
              </div>
            )}

            <form onSubmit={handleStartCheckout} noValidate className="space-y-4">
              {!isFreePlan && (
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
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="creator@channel.com"
                      className="w-full pl-10 pr-4 py-3 bg-app-inset border border-app-border rounded-xl text-sm text-app-text focus:outline-none focus:border-app-accent font-mono"
                    />
                  </div>
                </div>
              )}

              {errorMsg && (
                <p role="alert" className="text-xs font-mono text-red-400">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-nord-cyan w-full py-3.5 rounded-xl text-sm font-extrabold shadow-lg font-display cursor-pointer flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                {submitting
                  ? 'Connecting…'
                  : isFreePlan
                    ? user
                      ? 'Continue to Creator Studio'
                      : 'Start Free Preview'
                    : `Continue — ${price}`}
              </button>
            </form>

            {!isFreePlan && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setShowRedeemTab(true);
                }}
                className="mt-3 w-full text-center text-xs font-mono text-app-muted hover:text-app-accent cursor-pointer"
              >
                Already purchased? Redeem a license key
              </button>
            )}

            <div className="mt-4 pt-4 border-t border-app-border flex items-center justify-center gap-2 text-[11px] font-mono text-app-muted">
              <ShieldCheck className="w-4 h-4 text-app-accent" /> 14-day money-back guarantee • Instant key delivery
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
