import { Hero } from '../components/Hero';
import { BeforeAfterComparison } from '../components/BeforeAfterComparison';
import { FeatureGrid } from '../components/FeatureGrid';
import { Testimonials } from '../components/Testimonials';
import { Pricing } from '../components/Pricing';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth-context';

interface LandingPageProps {
  onOpenPricing: (planName?: string, price?: string) => void;
}

export const LandingPage = ({ onOpenPricing }: LandingPageProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleProcessUrl = (url: string) => {
    const target = `/url?video=${encodeURIComponent(url)}`;
    if (!user) {
      navigate(`/signup?redirect=${encodeURIComponent(target)}`);
      return;
    }
    navigate(target);
  };

  return (
    <>
      <Hero onProcessUrl={handleProcessUrl} />
      <BeforeAfterComparison />
      <FeatureGrid />
      <Testimonials />
      <Pricing onSelectPlan={(name, price) => onOpenPricing(name, price)} />
    </>
  );
};
