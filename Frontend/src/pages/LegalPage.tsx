import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

interface LegalPageProps {
  doc: 'terms' | 'privacy' | 'refunds';
}

export function LegalPage({ doc }: LegalPageProps) {
  const title =
    doc === 'terms'
      ? 'Terms of Service'
      : doc === 'privacy'
        ? 'Privacy Policy'
        : 'Refund & Cancellation Policy';

  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-xs font-mono text-app-muted hover:text-app-accent mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Shortify
      </Link>

      <div className="nord-card rounded-3xl p-7 sm:p-10 border border-app-border bg-app-surface space-y-6">
        <div className="flex items-center gap-2 text-app-accent font-mono text-xs font-bold uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4" /> Shortify Legal &amp; Compliance
        </div>
        <h1 className="text-3xl font-extrabold font-display text-app-text">{title}</h1>

        {doc === 'terms' && (
          <div className="space-y-4 text-sm text-app-muted leading-relaxed">
            <p>
              Shortify provides AI-assisted video transcription, highlight ranking, and MP4 clip rendering tools for creators, educators, and agencies.
            </p>
            <p>
              <strong className="text-app-text">1. Acceptable Use &amp; Copyright:</strong> You confirm that you own or hold permission to process the YouTube videos submitted through your account and comply with YouTube and copyright terms.
            </p>
            <p>
              <strong className="text-app-text">2. One-Time Licenses:</strong> Paid plans (<strong className="text-app-text">Creator Lifetime</strong> and <strong className="text-app-text">Studio Agency</strong>) grant perpetual v1.x access without recurring monthly fees, subject to fair-use processing quotas (100 videos for Creator, 500 for Agency) shown in Creator Studio.
            </p>
            <p>
              <strong className="text-app-text">3. Accounts:</strong> Registered account authentication is required before submitting or storing videos. You are responsible for keeping your password and license key confidential.
            </p>
          </div>
        )}

        {doc === 'privacy' && (
          <div className="space-y-4 text-sm text-app-muted leading-relaxed">
            <p>
              Shortify collects only the data needed to run your studio workspace: your name, email address, securely hashed password, saved video metadata, generated clip transcripts, and payment order references.
            </p>
            <p>
              <strong className="text-app-text">Payments &amp; Card Security:</strong> Shortify never receives or stores raw credit card numbers. Live transactions are handled directly by hosted payment processors (Stripe or Razorpay).
            </p>
            <p>
              <strong className="text-app-text">Media Processing:</strong> Video files processed by AI workers are stored only to generate and serve your requested clips and can be deleted anytime from Creator Studio.
            </p>
          </div>
        )}

        {doc === 'refunds' && (
          <div className="space-y-4 text-sm text-app-muted leading-relaxed">
            <p>
              All paid one-time licenses include a <strong className="text-app-text">14-day money-back guarantee</strong> from the date of purchase.
            </p>
            <p>
              <strong className="text-app-text">How to Request a Refund:</strong> Email our support team from your license delivery email with your Order ID or <code className="text-app-accent font-mono">SHRT-...</code> license key within 14 days of purchase. Verified refunds are processed back to your original payment method within 5–7 business days and revoke the corresponding license key.
            </p>
            <p>
              <strong className="text-app-text">Contact Support:</strong> <span className="font-mono text-app-accent">gundpa45@gmail.com</span>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
