import { useEffect, useState } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CheckoutModal } from './components/CheckoutModal';
import { DashboardView } from './components/DashboardView';
import { AuthPage } from './pages/AuthPage';
import { CreatorStudio } from './pages/CreatorStudio';
import { LandingPage } from './pages/LandingPage';
import { UrlPage } from './pages/UrlPage';
import { useSession } from './lib/session-context';
import type { ViewMode } from './types';

export function App() {
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState({ name: 'Creator Lifetime', price: '$49 one-time' });

  const navigate = useNavigate();
  const location = useLocation();
  const { setLastWorkRoute } = useSession();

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
  if (location.pathname === '/studio') return <CreatorStudio />;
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

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage onOpenPricing={handleOpenPricing} />} />
          <Route path="/url" element={<UrlPage />} />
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
