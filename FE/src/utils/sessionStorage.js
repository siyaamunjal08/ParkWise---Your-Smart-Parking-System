export const SESSION_KEY = 'sps_session';

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Extract only safe public display/identity fields so secrets or passwords
 * are never written to browser storage.
 */
function sanitizeSessionUser(rawUser = {}) {
  const userObj = rawUser && typeof rawUser === 'object' ? rawUser : {};
  const id = String(userObj.id || userObj._id || '');
  const name = typeof userObj.name === 'string' ? userObj.name : '';
  const email = typeof userObj.email === 'string' ? userObj.email : '';
  const role = userObj.role === 'admin' ? 'admin' : 'user';

  return { id, name, email, role };
}

/**
 * Mirrors SessionStore from public/js/storage.js using sessionStorage key 'sps_session'.
 * Stores JWT token + non-sensitive profile metadata; never stores passwords.
 */
export const SessionStore = Object.freeze({
  save(tokenOrUser, legacyUser) {
    const storage = getStorage();
    if (!storage) return false;

    let token = '';
    let rawUser = {};

    if (typeof tokenOrUser === 'string') {
      token = tokenOrUser;
      rawUser = legacyUser || {};
    } else if (tokenOrUser && typeof tokenOrUser === 'object') {
      token = typeof tokenOrUser.token === 'string' ? tokenOrUser.token : '';
      rawUser = tokenOrUser.user || tokenOrUser;
    }

    const cleanUser = sanitizeSessionUser(rawUser);
    const session = {
      token,
      userId: cleanUser.id,
      name: cleanUser.name,
      email: cleanUser.email,
      role: cleanUser.role,
      loginAt: new Date().toISOString(),
      user: cleanUser,
    };

    try {
      storage.setItem(SESSION_KEY, JSON.stringify(session));
      return true;
    } catch {
      return false;
    }
  },

  updateUser(rawUser) {
    const storage = getStorage();
    const current = SessionStore.get();
    if (!storage || !current) return false;

    const incoming = rawUser && typeof rawUser === 'object' ? rawUser : {};
    const mergedUser = sanitizeSessionUser({
      id: incoming.id || incoming._id || current.userId,
      name: incoming.name || current.name,
      email: incoming.email || current.email,
      role: incoming.role || current.role,
    });

    const updated = {
      ...current,
      userId: mergedUser.id,
      name: mergedUser.name,
      email: mergedUser.email,
      role: mergedUser.role,
      user: mergedUser,
    };

    try {
      storage.setItem(SESSION_KEY, JSON.stringify(updated));
      return true;
    } catch {
      return false;
    }
  },

  get() {
    const storage = getStorage();
    if (!storage) return null;

    try {
      const raw = storage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;

      const cleanUser = sanitizeSessionUser(parsed.user || parsed);
      return {
        token: typeof parsed.token === 'string' ? parsed.token : '',
        userId: cleanUser.id,
        name: cleanUser.name,
        email: cleanUser.email,
        role: cleanUser.role,
        loginAt: typeof parsed.loginAt === 'string' ? parsed.loginAt : '',
        user: cleanUser,
      };
    } catch {
      return null;
    }
  },

  getToken() {
    const token = SessionStore.get()?.token;
    return token ? token : null;
  },

  isLoggedIn() {
    const session = SessionStore.get();
    return Boolean(session && session.token);
  },

  getUserId() {
    const session = SessionStore.get();
    return session?.userId || session?.user?.id || null;
  },

  getName() {
    return SessionStore.get()?.name || null;
  },

  getUser() {
    const session = SessionStore.get();
    return session?.token ? session.user : null;
  },

  clear() {
    const storage = getStorage();
    if (!storage) return;
    try {
      storage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage removal failures
    }
  },
});

export default SessionStore;
