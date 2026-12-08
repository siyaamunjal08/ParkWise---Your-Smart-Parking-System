import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import authService from '../services/authService';
import SessionStore from '../utils/sessionStorage';

const AuthContext = createContext(null);

function sanitizeUserDto(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') return null;
  const id = String(rawUser.id || rawUser._id || '');
  const name = typeof rawUser.name === 'string' ? rawUser.name : '';
  const email = typeof rawUser.email === 'string' ? rawUser.email : '';
  const phone = typeof rawUser.phone === 'string' ? rawUser.phone : '';
  const role = rawUser.role === 'admin' ? 'admin' : 'user';

  return { id, name, email, phone, role };
}

async function fetchSessionProfile(signal) {
  try {
    const data = await authService.getProfile({ signal });

    if (data && data.success && data.user) {
      return {
        status: 'authenticated',
        user: sanitizeUserDto(data.user),
      };
    }

    return { status: 'invalid' };
  } catch (err) {
    if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
      return { status: 'aborted' };
    }
    if (err?.status === 401) {
      return { status: 'unauthorized', error: err };
    }
    if (err?.status === 403) {
      return { status: 'forbidden', error: err };
    }
    return { status: 'network_error', error: err };
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => SessionStore.getToken());
  const [authLoading, setAuthLoading] = useState(() => Boolean(SessionStore.getToken()));
  const [forbidden, setForbidden] = useState(false);
  const [networkError, setNetworkError] = useState('');

  const verifySeqRef = useRef(0);

  const clearNetworkError = useCallback(() => {
    setNetworkError('');
  }, []);

  const clearForbidden = useCallback(() => {
    setForbidden(false);
  }, []);

  const applySessionOutcome = useCallback((seq, storedToken, outcome, signal) => {
    if (seq !== verifySeqRef.current || signal?.aborted || outcome.status === 'aborted') {
      return { authenticated: false, aborted: true };
    }

    if (outcome.status === 'authenticated') {
      SessionStore.updateUser(outcome.user);
      setToken(storedToken);
      setUser(outcome.user);
      setForbidden(false);
      setNetworkError('');
      setAuthLoading(false);
      return { authenticated: true, user: outcome.user };
    }

    if (outcome.status === 'unauthorized') {
      SessionStore.clear();
      setToken(null);
      setUser(null);
      setForbidden(false);
      setNetworkError('');
      setAuthLoading(false);
      return { authenticated: false, reason: 'UNAUTHORIZED', error: outcome.error };
    }

    if (outcome.status === 'forbidden') {
      // Preserve session token on 403 role/permission rejection
      setToken(storedToken);
      setForbidden(true);
      setNetworkError('');
      setAuthLoading(false);
      return { authenticated: true, forbidden: true, reason: 'FORBIDDEN', error: outcome.error };
    }

    if (outcome.status === 'network_error') {
      // Preserve token on network/5xx errors without declaring session valid
      setToken(storedToken);
      setUser(null);
      setForbidden(false);
      setNetworkError(
        outcome.error?.message || 'Unable to connect to the server to verify your session.'
      );
      setAuthLoading(false);
      return {
        authenticated: false,
        networkError: true,
        reason: 'SERVER_OR_NETWORK_ERROR',
        error: outcome.error,
      };
    }

    setUser(null);
    setForbidden(false);
    setAuthLoading(false);
    return { authenticated: false, reason: 'INVALID_RESPONSE' };
  }, []);

  const refreshSession = useCallback(
    async (signal) => {
      const seq = ++verifySeqRef.current;
      const storedToken = SessionStore.getToken();

      if (!storedToken) {
        setToken(null);
        setUser(null);
        setForbidden(false);
        setNetworkError('');
        setAuthLoading(false);
        return { authenticated: false, reason: 'NO_TOKEN' };
      }

      setToken(storedToken);
      setAuthLoading(true);
      const outcome = await fetchSessionProfile(signal);
      return applySessionOutcome(seq, storedToken, outcome, signal);
    },
    [applySessionOutcome]
  );

  useEffect(() => {
    const initialToken = SessionStore.getToken();
    if (!initialToken) return undefined;

    const seq = ++verifySeqRef.current;
    const controller = new AbortController();

    fetchSessionProfile(controller.signal).then((outcome) => {
      applySessionOutcome(seq, initialToken, outcome, controller.signal);
    });

    return () => {
      controller.abort();
    };
  }, [applySessionOutcome]);

  const applyAuthSuccess = useCallback((data, fallbackMessage) => {
    verifySeqRef.current += 1;
    const cleanUser = sanitizeUserDto(data.user);
    SessionStore.save(data.token, cleanUser);
    setToken(data.token);
    setUser(cleanUser);
    setForbidden(false);
    setNetworkError('');
    setAuthLoading(false);
    return {
      success: true,
      message: data.message || fallbackMessage(cleanUser),
      user: cleanUser,
    };
  }, []);

  const login = useCallback(
    async (credentialsOrEmail, maybePassword) => {
      const rawEmail =
        typeof credentialsOrEmail === 'string'
          ? credentialsOrEmail
          : credentialsOrEmail?.email;
      const rawPassword =
        typeof credentialsOrEmail === 'string'
          ? maybePassword
          : credentialsOrEmail?.password;

      try {
        const data = await authService.login({
          email: rawEmail,
          password: rawPassword,
        });

        if (data && data.success && data.token && data.user) {
          return applyAuthSuccess(data, (cleanUser) => `Welcome back, ${cleanUser.name}!`);
        }

        return {
          success: false,
          message: 'Invalid email or password.',
          code: 'INVALID_CREDENTIALS',
        };
      } catch (err) {
        if (err?.status === 401) {
          return {
            success: false,
            message: 'Invalid email or password.',
            code: 'INVALID_CREDENTIALS',
          };
        }

        return {
          success: false,
          message:
            err?.message || 'Login failed. Please check your connection and try again.',
          code: err?.code || 'LOGIN_ERROR',
          networkError: Boolean(err?.isNetwork),
        };
      }
    },
    [applyAuthSuccess]
  );

  const register = useCallback(
    async (userData) => {
      try {
        const data = await authService.register({
          name: userData?.name,
          email: userData?.email,
          phone: userData?.phone,
          password: userData?.password,
        });

        if (data && data.success && data.token && data.user) {
          return applyAuthSuccess(
            data,
            (cleanUser) => `Welcome, ${cleanUser.name}! Your account has been created.`
          );
        }

        return {
          success: false,
          message: (data && data.message) || 'Registration failed. Please try again.',
          code: (data && data.code) || 'REGISTRATION_FAILED',
        };
      } catch (err) {
        return {
          success: false,
          message:
            err?.message ||
            'Registration failed. Please check your details and try again.',
          code: err?.code || 'REGISTRATION_ERROR',
          networkError: Boolean(err?.isNetwork),
        };
      }
    },
    [applyAuthSuccess]
  );

  const logout = useCallback(() => {
    verifySeqRef.current += 1;
    SessionStore.clear();
    setToken(null);
    setUser(null);
    setForbidden(false);
    setNetworkError('');
    setAuthLoading(false);
  }, []);

  const isAuthenticated = Boolean(user && token);
  const isAdmin = Boolean(isAuthenticated && user?.role === 'admin');

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated,
      isAdmin,
      forbidden,
      authLoading,
      networkError,
      login,
      register,
      logout,
      refreshSession,
      clearNetworkError,
      clearForbidden,
    }),
    [
      user,
      token,
      isAuthenticated,
      isAdmin,
      forbidden,
      authLoading,
      networkError,
      login,
      register,
      logout,
      refreshSession,
      clearNetworkError,
      clearForbidden,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}

export default AuthContext;
