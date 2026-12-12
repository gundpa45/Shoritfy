import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Film, LockKeyhole, Mail, Sparkles } from 'lucide-react';
import { ThemeSwitcher } from '../theme/ThemeSwitcher';
import { useAuth } from '../lib/auth-context';
import './AuthPage.css';

type Field = 'name' | 'email' | 'password' | 'confirmPassword';
type Values = Record<Field, string>;
const initialValues: Values = { name: '', email: '', password: '', confirmPassword: '' };

export function AuthPage({ mode }: { mode: 'signup' | 'signin' }) {
  const signingUp = mode === 'signup';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawRedirect = searchParams.get('redirect') || '';
  const safeRedirect = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/studio';
  const { login, register } = useAuth();

  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Values>>({});
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  function update(field: Field, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    if (serverError) setServerError('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Partial<Values> = {};
    if (signingUp && !values.name.trim()) next.name = 'Enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = 'Enter a valid email address.';
    if (!values.password) next.password = 'Enter your password.';
    else if (signingUp && values.password.length < 8) next.password = 'Use at least 8 characters.';
    if (signingUp && values.confirmPassword !== values.password) next.confirmPassword = 'Your passwords do not match.';

    setErrors(next);
    setServerError('');

    const firstError = Object.keys(next)[0];
    if (firstError) {
      form.current?.querySelector<HTMLInputElement>(`[name="${firstError}"]`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (signingUp) {
        await register(values.name.trim(), values.email.trim(), values.password);
      } else {
        await login(values.email.trim(), values.password);
      }
      navigate(safeRedirect);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function field(name: Field, label: string, type: string, autoComplete: string, placeholder: string) {
    const passwordField = type === 'password';
    return (
      <div className="auth-field">
        <label htmlFor={`auth-${name}`}>{label}</label>
        <div className="auth-input-wrap">
          {name === 'email' && <Mail size={17} aria-hidden="true" />}
          {passwordField && <LockKeyhole size={17} aria-hidden="true" />}
          <input
            id={`auth-${name}`}
            name={name}
            type={passwordField && showPassword ? 'text' : type}
            autoComplete={autoComplete}
            value={values[name]}
            onChange={(event) => update(name, event.target.value)}
            placeholder={placeholder}
            required
            aria-invalid={Boolean(errors[name])}
            aria-describedby={
              errors[name] ? `auth-${name}-error` : name === 'password' && signingUp ? 'password-hint' : undefined
            }
          />
          {name === 'password' && (
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          )}
        </div>
        {errors[name] && (
          <p className="auth-error" id={`auth-${name}-error`}>
            {errors[name]}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="auth-page">
      <header className="auth-header">
        <Link className="auth-brand" to="/">
          <span><Sparkles size={20} /></span>
          SHORTIFY<small>CREATOR STUDIO</small>
        </Link>
        <ThemeSwitcher />
      </header>
      <main className="auth-main">
        <section className="auth-story" aria-label="Welcome to Shortify">
          <p className="auth-eyebrow">YOUR IDEAS. MORE POSSIBILITIES.</p>
          <h2>Big ideas.<br />Short clips.<br /><em>Your next chapter.</em></h2>
          <p className="auth-story-intro">Save your processed clips, transcripts, and license across every device.</p>
          <div className="auth-art" aria-hidden="true">
            <div className="auth-art-grid" />
            <div className="auth-source">
              <Film size={27} /><span>One long video</span>
              <div className="auth-wave">
                {Array.from({ length: 23 }, (_, i) => (
                  <i key={i} style={{ height: `${12 + ((i * 17) % 34)}px` }} />
                ))}
              </div>
            </div>
            <div className="auth-art-line" />
            <div className="auth-mini-clips">
              <div><span>01</span><Film size={28} /><small>The opening</small></div>
              <div><span>02</span><Sparkles size={28} /><small>The moment</small></div>
              <div><span>03</span><Film size={28} /><small>The takeaway</small></div>
            </div>
          </div>
          <p className="auth-story-footer"><Sparkles size={15} /> More room to create. Less time searching.</p>
        </section>
        <section className="auth-form-panel" aria-labelledby="auth-title">
          <Link to="/" className="auth-back"><ArrowLeft size={15} /> Back to landing</Link>
          <div className="auth-form-heading">
            <span className="auth-form-icon"><Sparkles size={23} /></span>
            <p className="auth-eyebrow">{signingUp ? 'START YOUR NEXT CHAPTER' : 'YOUR STUDIO IS WAITING'}</p>
            <h1 id="auth-title">{signingUp ? 'Create your Shortify account.' : 'Welcome back.'}</h1>
            <p>
              {safeRedirect.startsWith('/url')
                ? 'Sign in or create a free account to process your YouTube video and save generated clips.'
                : signingUp
                  ? 'Save generated clips and unlock Creator Studio history.'
                  : 'Sign in to access your saved video projects.'}
            </p>
          </div>
          <form ref={form} onSubmit={submit} noValidate>
            {signingUp && field('name', 'Your name', 'text', 'name', 'What should we call you?')}
            {field('email', 'Email address', 'email', 'email', 'you@example.com')}
            {field('password', 'Password', 'password', signingUp ? 'new-password' : 'current-password', signingUp ? 'Create a password' : 'Enter your password')}
            {signingUp && <p className="auth-password-hint" id="password-hint"><Check size={13} /> At least 8 characters</p>}
            {signingUp && field('confirmPassword', 'Confirm password', 'password', 'new-password', 'Enter your password again')}
            {serverError && <p className="auth-error" role="alert" style={{ marginBottom: '12px' }}>{serverError}</p>}
            <button type="submit" className="auth-submit" disabled={submitting}>
              {submitting ? 'Please wait…' : signingUp ? 'Create account' : 'Sign in'}
              <ArrowRight size={17} />
            </button>
          </form>
          <p className="auth-switch">
            {signingUp ? 'Already have an account?' : 'New to Shortify?'}{' '}
            <Link
              to={`${signingUp ? '/signin' : '/signup'}${rawRedirect ? `?redirect=${encodeURIComponent(safeRedirect)}` : ''}`}
            >
              {signingUp ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
          <div className="auth-guest">
            <span>Just looking around?</span>
            <Link to="/studio">Explore Creator Studio <ArrowRight size={14} /></Link>
          </div>
        </section>
      </main>
      <footer className="auth-footer">
        <span>SHORTIFY · AI VIDEO CLIPPING STUDIO</span>
        <Link to="/">Back to home</Link>
      </footer>
    </div>
  );
}
