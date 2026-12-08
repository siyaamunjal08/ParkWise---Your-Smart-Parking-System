import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getSafeReturnUrl } from '../utils/returnUrl';
import {
  validateEmail,
  validateLoginForm,
  validateLoginPassword,
} from '../utils/validation';

function LoginPage({ onSubmitLogin }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, isAuthenticated, authLoading } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const rawReturnUrl = searchParams.get('returnUrl');
  const safeReturnTarget = getSafeReturnUrl(rawReturnUrl, '/dashboard');

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(safeReturnTarget, { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate, safeReturnTarget]);

  const validateField = (fieldName, value) => {
    const result =
      fieldName === 'email'
        ? validateEmail(value)
        : validateLoginPassword(value);
    setErrors((prev) => ({
      ...prev,
      [fieldName]: result.valid ? '' : result.error,
    }));
  };

  const handleEmailChange = (event) => {
    const nextValue = event.target.value;
    setEmail(nextValue);
    setFormError('');
    if (errors.email) {
      validateField('email', nextValue);
    }
  };

  const handlePasswordChange = (event) => {
    const nextValue = event.target.value;
    setPassword(nextValue);
    setFormError('');
    if (errors.password) {
      validateField('password', nextValue);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setFormError('');

    const result = validateLoginForm({ email, password });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const credentials = { email: email.trim().toLowerCase(), password };
      if (onSubmitLogin) {
        await onSubmitLogin(credentials);
        return;
      }

      const authResult = await login(credentials);
      if (!authResult?.success) {
        const message =
          authResult?.code === 'INVALID_CREDENTIALS'
            ? 'Invalid email or password.'
            : authResult?.message || 'Invalid email or password.';
        setFormError(message);
        setPassword('');
        return;
      }

      showToast(
        authResult.message || `Welcome back, ${authResult.user?.name || 'Driver'}!`,
        'success'
      );
      navigate(safeReturnTarget, { replace: true });
    } catch {
      setFormError('An unexpected error occurred during login. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const registerLink = rawReturnUrl
    ? `/register?returnUrl=${encodeURIComponent(rawReturnUrl)}`
    : '/register';

  return (
    <section
      id="login"
      className="auth-card w-full max-w-[460px] p-5 sm:p-8"
      aria-labelledby="login-heading"
    >
      <header className="auth-card-header">
        <h1 id="login-heading">Welcome Back</h1>
        <p className="page-subtitle">
          Login to access your bookings and manage your reservations.
        </p>
        <p className="auth-notice">
          Cloud Authentication active. Please sign in with your registered account credentials.
        </p>
      </header>

      <form
        id="login-form"
        className="stack-form"
        aria-label="Login form"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="form-group">
          <label htmlFor="login-email">Email</label>
          <input
            type="email"
            id="login-email"
            name="email"
            placeholder="Enter your email address"
            autoComplete="email"
            required
            value={email}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            onChange={handleEmailChange}
            onBlur={() => validateField('email', email)}
          />
          {errors.email && (
            <p id="login-email-error" className="form-error" role="alert">
              {errors.email}
            </p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="login-password">Password</label>
          <input
            type="password"
            id="login-password"
            name="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            required
            minLength={8}
            maxLength={64}
            value={password}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            onChange={handlePasswordChange}
            onBlur={() => validateField('password', password)}
          />
          {errors.password && (
            <p id="login-password-error" className="form-error" role="alert">
              {errors.password}
            </p>
          )}
        </div>

        {formError && (
          <div className="form-error-banner" role="alert">
            {formError}
          </div>
        )}

        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Logging in...' : 'Login'}
        </button>
      </form>

      <p className="auth-switch-text">
        Don&apos;t have an account?{' '}
        <Link to={registerLink} className="auth-switch-link">
          Register here
        </Link>
      </p>
    </section>
  );
}

export default LoginPage;
