import { useEffect, useState } from 'react';
import { Routes, Route, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CheckoutModal } from './components/CheckoutModal';
import { DashboardView } from './components/DashboardView';
import { AuthPage } from './pages/AuthPage';
import { CreatorStudio } from './pages/CreatorStudio';
import { LandingPage } from './pages/LandingPage';
import { LegalPage } from './pages/LegalPage';
import { UrlPage } from './pages/UrlPage';
import { API_URL } from './lib/api';
import { useAuth } from './lib/auth-context';
import { useSession } from './lib/session-context';

import type { ViewMode } from './types';

export function App() {
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState({ name: 'Creator Lifetime', price: '$49 one-time' });
  const [checkoutBanner, setCheckoutBanner] = useState<string>('');

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshUser } = useAuth();
  const { setLastWorkRoute } = useSession();

  useEffect(() => {
    const checkoutStatus = searchParams.get('checkout');
    const orderId = searchParams.get('orderId');
    const sessionId = searchParams.get('session_id');
    if (!checkoutStatus) return;

    const cleanParams = () => {
      const next = new URLSearchParams(searchParams);
      next.delete('checkout');
      next.delete('orderId');
      next.delete('session_id');
      setSearchParams(next, { replace: true });
    };

    if (checkoutStatus === 'success' && orderId && sessionId) {
      fetch(`${API_URL}/api/v1/billing/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, sessionId }),
      })
        .then((res) => res.json().catch(() => null))
        .then(async (body) => {
          if (body?.success && body?.licenseKey) {
            setCheckoutBanner(`Payment confirmed! License activated: ${body.licenseKey}`);
            await refreshUser();
          } else {
            setCheckoutBanner(body?.error || 'Could not confirm payment yet. Please refresh shortly.');
          }
        })
        .catch(() => {
          setCheckoutBanner('Could not verify payment status automatically.');
        })
        .finally(cleanParams);
    } else if (checkoutStatus === 'cancelled') {
      setCheckoutBanner('Checkout cancelled — your account has not been charged.');
      cleanParams();
    }
  }, [searchParams, setSearchParams, refreshUser]);

  useEffect(() => {
    const page =
      location.pathname === '/signup'
        ? 'Sign up'
        : location.pathname === '/signin'
          ? 'Sign in'
          : location.pathname === '/url'
            ? 'Studio Pipeline'
            : 'Creator Studio';
    document.title = `${page} · Shortify`;

    if (location.pathname === '/url' || location.pathname.startsWith('/studio')) {
      setLastWorkRoute(`${location.pathname}${location.search}`);
    }

    if (location.hash) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    } else if (!location.search.includes('clip=')) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.search, location.hash, setLastWorkRoute]);

  const viewMode: ViewMode = location.pathname.startsWith('/studio') ? 'dashboard' : 'landing';

  const handleOpenPricing = (planName = 'Creator Lifetime', price = '$49 one-time') => {
    setSelectedPlan({ name: planName, price });
    setIsCheckoutOpen(true);
  };

  if (location.pathname === '/signup') return <AuthPage key="signup" mode="signup" />;
  if (location.pathname === '/signin') return <AuthPage key="signin" mode="signin" />;
  if (location.pathname === '/studio') {
    return (
      <>
        <CreatorStudio onOpenPricing={handleOpenPricing} />
        <CheckoutModal
          isOpen={isCheckoutOpen}
          onClose={() => setIsCheckoutOpen(false)}
          planName={selectedPlan.name}
          price={selectedPlan.price}
        />
      </>
    );
  }
  if (location.pathname === '/studio/demo') return <DashboardView onBackToLanding={() => navigate('/studio')} />;

  return (
    <div className="min-h-screen bg-app-bg text-app-text flex flex-col font-sans">
      <Navbar
        viewMode={viewMode}
        setViewMode={(mode) => {
          navigate(mode === 'landing' ? '/' : '/studio');
        }}
        onOpenPricing={() => handleOpenPricing()}
      />

      {checkoutBanner && (
        <div className="bg-app-accent/15 border-b border-app-accent/35 px-4 py-2.5 text-center text-xs font-mono text-app-accent flex items-center justify-center gap-4">
          <span>{checkoutBanner}</span>
          <button
            type="button"
            onClick={() => setCheckoutBanner('')}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage onOpenPricing={handleOpenPricing} />} />
          <Route path="/url" element={<UrlPage onOpenPricing={handleOpenPricing} />} />
          <Route path="/terms" element={<LegalPage doc="terms" />} />
          <Route path="/privacy" element={<LegalPage doc="privacy" />} />
          <Route path="/refunds" element={<LegalPage doc="refunds" />} />
        </Routes>
      </main>

      <Footer />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        planName={selectedPlan.name}
        price={selectedPlan.price}
      />
    </div>
  );
}

export default App;
