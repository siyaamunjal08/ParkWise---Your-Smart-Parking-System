import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getSafeReturnUrl } from '../utils/returnUrl';
import {
  validateConfirmPassword,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
  validateRegisterForm,
} from '../utils/validation';

function mapRegisterServerErrors(code, message) {
  const safeMsg = message || 'Registration failed. Please check your details.';
  if (
    code === 'EMAIL_ALREADY_EXISTS' ||
    code === 'INVALID_EMAIL' ||
    /already exists/i.test(safeMsg)
  ) {
    return { fieldErrors: { email: safeMsg }, formError: '' };
  }
  if (code === 'INVALID_PASSWORD') {
    return { fieldErrors: { password: safeMsg }, formError: '' };
  }
  if (code === 'INVALID_PHONE') {
    return { fieldErrors: { phone: safeMsg }, formError: '' };
  }
  if (code === 'INVALID_NAME') {
    return { fieldErrors: { name: safeMsg }, formError: '' };
  }
  return { fieldErrors: {}, formError: safeMsg };
}

function RegisterPage({ onSubmitRegister }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { register, isAuthenticated, authLoading } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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

  const validateSingleField = (fieldName, value, currentPassword = password) => {
    let result = { valid: true, error: '' };
    if (fieldName === 'name') result = validateName(value);
    else if (fieldName === 'email') result = validateEmail(value);
    else if (fieldName === 'phone') result = validatePhone(value);
    else if (fieldName === 'password') result = validatePassword(value);
    else if (fieldName === 'confirmPassword') {
      result = validateConfirmPassword(value, currentPassword);
    }

    setErrors((prev) => ({
      ...prev,
      [fieldName]: result.valid ? '' : result.error,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setFormError('');

    const validationPayload = { name, email, phone, password, confirmPassword };
    const result = validateRegisterForm(validationPayload);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      // Strict field allowlist sent to backend (never send confirmPassword or role)
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
      };

      if (onSubmitRegister) {
        await onSubmitRegister(payload);
        return;
      }

      const authResult = await register(payload);
      if (!authResult?.success) {
        const mapped = mapRegisterServerErrors(authResult?.code, authResult?.message);
        if (Object.keys(mapped.fieldErrors).length > 0) {
          setErrors(mapped.fieldErrors);
        }
        if (mapped.formError) {
          setFormError(mapped.formError);
        }
        return;
      }

      showToast(
        authResult.message || 'Account created successfully!',
        'success'
      );
      navigate(safeReturnTarget, { replace: true });
    } catch {
      setFormError('An unexpected error occurred during registration. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const loginLink = rawReturnUrl
    ? `/login?returnUrl=${encodeURIComponent(rawReturnUrl)}`
    : '/login';

  return (
    <section
      id="register"
      className="auth-card w-full max-w-[460px] p-5 sm:p-8"
      aria-labelledby="register-heading"
    >
      <header className="auth-card-header">
        <h1 id="register-heading">Create an Account</h1>
        <p className="page-subtitle">
          Sign up to book parking slots and manage your reservations.
        </p>
        <p className="auth-notice">
          Cloud Authentication active. Please register a new account to access parking reservations.
        </p>
      </header>

      <form
        id="register-form"
        className="stack-form"
        aria-label="Registration form"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="form-group">
          <label htmlFor="register-name">Name</label>
          <input
            type="text"
            id="register-name"
            name="name"
            placeholder="Enter your full name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={100}
            value={name}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'register-name-error' : undefined}
            onChange={(event) => {
              const val = event.target.value;
              setName(val);
              setFormError('');
              if (errors.name) validateSingleField('name', val);
            }}
            onBlur={() => validateSingleField('name', name)}
          />
          {errors.name && (
            <p id="register-name-error" className="form-error" role="alert">
              {errors.name}
            </p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="register-email">Email</label>
          <input
            type="email"
            id="register-email"
            name="email"
            placeholder="Enter your email address"
            autoComplete="email"
            required
            value={email}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            onChange={(event) => {
              const val = event.target.value;
              setEmail(val);
              setFormError('');
              if (errors.email) validateSingleField('email', val);
            }}
            onBlur={() => validateSingleField('email', email)}
          />
          {errors.email && (
            <p id="register-email-error" className="form-error" role="alert">
              {errors.email}
            </p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="register-phone">Phone</label>
          <input
            type="tel"
            id="register-phone"
            name="phone"
            placeholder="Enter your phone number"
            autoComplete="tel"
            required
            value={phone}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'register-phone-error' : undefined}
            onChange={(event) => {
              const val = event.target.value;
              setPhone(val);
              setFormError('');
              if (errors.phone) validateSingleField('phone', val);
            }}
            onBlur={() => validateSingleField('phone', phone)}
          />
          {errors.phone && (
            <p id="register-phone-error" className="form-error" role="alert">
              {errors.phone}
            </p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="register-password">Password</label>
          <input
            type="password"
            id="register-password"
            name="password"
            placeholder="Create a password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={64}
            value={password}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'register-password-error' : undefined}
            onChange={(event) => {
              const val = event.target.value;
              setPassword(val);
              setFormError('');
              if (errors.password) validateSingleField('password', val);
              if (errors.confirmPassword) {
                validateSingleField('confirmPassword', confirmPassword, val);
              }
            }}
            onBlur={() => validateSingleField('password', password)}
          />
          {errors.password && (
            <p id="register-password-error" className="form-error" role="alert">
              {errors.password}
            </p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="register-confirm-password">Confirm Password</label>
          <input
            type="password"
            id="register-confirm-password"
            name="confirmPassword"
            placeholder="Re-enter your password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={64}
            value={confirmPassword}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.confirmPassword)}
            aria-describedby={
              errors.confirmPassword ? 'register-confirm-error' : undefined
            }
            onChange={(event) => {
              const val = event.target.value;
              setConfirmPassword(val);
              setFormError('');
              if (errors.confirmPassword) {
                validateSingleField('confirmPassword', val);
              }
            }}
            onBlur={() =>
              validateSingleField('confirmPassword', confirmPassword)
            }
          />
          {errors.confirmPassword && (
            <p id="register-confirm-error" className="form-error" role="alert">
              {errors.confirmPassword}
            </p>
          )}
        </div>

        {formError && (
          <div className="form-error-banner" role="alert">
            {formError}
          </div>
        )}

        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account...' : 'Register'}
        </button>
      </form>

      <p className="auth-switch-text">
        Already have an account?{' '}
        <Link to={loginLink} className="auth-switch-link">
          Login here
        </Link>
      </p>
    </section>
  );
}

export default RegisterPage;
