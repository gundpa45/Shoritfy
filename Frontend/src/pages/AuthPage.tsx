
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Film,
  LockKeyhole,
  Mail,
  Sparkles,
} from 'lucide-react';

import { ThemeSwitcher } from '../theme/ThemeSwitcher';
import { useAuth } from '../lib/auth-context';
import { useGoogleLogin } from '@react-oauth/google';
import './AuthPage.css';

type Field = 'name' | 'email' | 'password' | 'confirmPassword';
type Values = Record<Field, string>;

const initialValues: Values = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export function AuthPage({ mode }: { mode: 'signup' | 'signin' }) {
  const signingUp = mode === 'signup';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawRedirect = searchParams.get('redirect') || '';

  const safeRedirect =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/studio';

  const { login, register, loginWithGoogle } = useAuth();

  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Values>>({});
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const form = useRef<HTMLFormElement>(null);

  // Google Authentication
  const googleLogin = useGoogleLogin({
    flow: 'auth-code',

    onSuccess: async (response) => {
      setServerError('');
      setSubmitting(true);

      try {
        if (!response.code) {
          throw new Error('Google authorization code is missing.');
        }

        await loginWithGoogle(response.code);
        navigate(safeRedirect);
      } catch (err) {
        setServerError(
          err instanceof Error
            ? err.message
            : 'Google authentication failed. Please try again.'
        );
      } finally {
        setSubmitting(false);
      }
    },

    onError: () => {
      setServerError('Google authentication failed. Please try again.');
    },
  });

  function update(field: Field, value: string) {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    if (serverError) setServerError('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    const next: Partial<Values> = {};

    if (signingUp && !values.name.trim())
      next.name = 'Enter your name.';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))
      next.email = 'Enter a valid email address.';

    if (!values.password)
      next.password = 'Enter your password.';
    else if (signingUp && values.password.length < 8)
      next.password = 'Use at least 8 characters.';

    if (signingUp && values.confirmPassword !== values.password)
      next.confirmPassword = 'Your passwords do not match.';

    setErrors(next);
    setServerError('');

    const firstError = Object.keys(next)[0];

    if (firstError) {
      form.current
        ?.querySelector<HTMLInputElement>(`[name="${firstError}"]`)
        ?.focus();

      return;
    }

    setSubmitting(true);

    try {
      if (signingUp) {
        await register(
          values.name.trim(),
          values.email.trim(),
          values.password
        );
      } else {
        await login(values.email.trim(), values.password);
      }

      navigate(safeRedirect);
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message
          : 'Authentication failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  function field(
    name: Field,
    label: string,
    type: string,
    autoComplete: string,
    placeholder: string
  ) {
    const passwordField = type === 'password';

    return (
      <div className="auth-field">
        <label htmlFor={`auth-${name}`}>{label}</label>

        <div className="auth-input-wrap">
          {name === 'email' && (
            <Mail size={17} aria-hidden="true" />
          )}

          {passwordField && (
            <LockKeyhole size={17} aria-hidden="true" />
          )}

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
              errors[name]
                ? `auth-${name}-error`
                : name === 'password' && signingUp
                  ? 'password-hint'
                  : undefined
            }
          />

          {name === 'password' && (
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={
                showPassword ? 'Hide passwords' : 'Show passwords'
              }
              aria-pressed={showPassword}
            >
              {showPassword ? (
                <EyeOff size={17} />
              ) : (
                <Eye size={17} />
              )}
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
          <span>
            <Sparkles size={20} />
          </span>
          SHORTIFY<small>CREATOR STUDIO</small>
        </Link>

        <ThemeSwitcher />
      </header>

      <main className="auth-main">
        <section
          className="auth-story"
          aria-label="Welcome to Shortify"
        >
          <p className="auth-eyebrow">
            YOUR IDEAS. MORE POSSIBILITIES.
          </p>

          <h2>
            Big ideas.
            <br />
            Short clips.
            <br />
            <em>Your next chapter.</em>
          </h2>

          <p className="auth-story-intro">
            Save your processed clips, transcripts, and license
            across every device.
          </p>

          <div className="auth-art" aria-hidden="true">
            <div className="auth-art-grid" />

            <div className="auth-source">
              <Film size={27} />
              <span>One long video</span>

              <div className="auth-wave">
                {Array.from({ length: 23 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      height: `${12 + ((i * 17) % 34)}px`,
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="auth-art-line" />

            <div className="auth-mini-clips">
              <div>
                <span>01</span>
                <Film size={28} />
                <small>The opening</small>
              </div>

              <div>
                <span>02</span>
                <Sparkles size={28} />
                <small>The moment</small>
              </div>

              <div>
                <span>03</span>
                <Film size={28} />
                <small>The takeaway</small>
              </div>
            </div>
          </div>

          <p className="auth-story-footer">
            <Sparkles size={15} />
            More room to create. Less time searching.
          </p>
        </section>

        <section
          className="auth-form-panel"
          aria-labelledby="auth-title"
        >
          <Link to="/" className="auth-back">
            <ArrowLeft size={15} /> Back to landing
          </Link>

          <div className="auth-form-heading">
            <span className="auth-form-icon">
              <Sparkles size={23} />
            </span>

            <p className="auth-eyebrow">
              {signingUp
                ? 'START YOUR NEXT CHAPTER'
                : 'YOUR STUDIO IS WAITING'}
            </p>

            <h1 id="auth-title">
              {signingUp
                ? 'Create your Shortify account.'
                : 'Welcome back.'}
            </h1>

            <p>
              {safeRedirect.startsWith('/url')
                ? 'Sign in or create a free account to process your YouTube video and save generated clips.'
                : signingUp
                  ? 'Save generated clips and unlock Creator Studio history.'
                  : 'Sign in to access your saved video projects.'}
            </p>
          </div>

          <form ref={form} onSubmit={submit} noValidate>
            {signingUp &&
              field(
                'name',
                'Your name',
                'text',
                'name',
                'What should we call you?'
              )}

            {field(
              'email',
              'Email address',
              'email',
              'email',
              'you@example.com'
            )}

            {field(
              'password',
              'Password',
              'password',
              signingUp ? 'new-password' : 'current-password',
              signingUp ? 'Create a password' : 'Enter your password'
            )}

            {signingUp && (
              <p className="auth-password-hint" id="password-hint">
                <Check size={13} /> At least 8 characters
              </p>
            )}

            {signingUp &&
              field(
                'confirmPassword',
                'Confirm password',
                'password',
                'new-password',
                'Enter your password again'
              )}

            {serverError && (
              <p
                className="auth-error"
                role="alert"
                style={{ marginBottom: '12px' }}
              >
                {serverError}
              </p>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={submitting}
            >
              {submitting
                ? 'Please wait…'
                : signingUp
                  ? 'Create account'
                  : 'Sign in'}

              <ArrowRight size={17} />
            </button>
          </form>

          {/* Google Authentication - Start */}

          <div className="auth-divider">
            <span />
            <p>or</p>
            <span />
          </div>

          <div className="auth-google">
            <button
              type="button"
              className="auth-google-button"
              onClick={() => {
                setServerError('');
                googleLogin();
              }}
              disabled={submitting}
            >
              <svg
                className="auth-google-icon"
                viewBox="0 0 48 48"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />

                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6C44.4 38.03 46.98 31.87 46.98 24.55z"
                />

                <path
                  fill="#FBBC05"
                  d="M10.53 28.59C10.05 27.14 9.77 25.6 9.77 24s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24s.92 7.54 2.56 10.78l7.97-6.19z"
                />

                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>

              <span>Continue with Google</span>
            </button>
          </div>

          {/* Google Authentication - End */}

          <p className="auth-switch">
            {signingUp
              ? 'Already have an account?'
              : 'New to Shortify?'}{' '}

            <Link
              to={`${signingUp ? '/signin' : '/signup'}${
                rawRedirect
                  ? `?redirect=${encodeURIComponent(safeRedirect)}`
                  : ''
              }`}
            >
              {signingUp ? 'Sign in' : 'Create an account'}
            </Link>
          </p>

          <div className="auth-guest">
            <span>Just looking around?</span>

            <Link to="/studio">
              Explore Creator Studio <ArrowRight size={14} />
            </Link>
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
