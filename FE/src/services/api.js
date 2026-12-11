import axios from 'axios';
import SessionStore from '../utils/sessionStorage';

export class ApiError extends Error {
  constructor(
    message,
    { status = 0, code = 'API_ERROR', data = null, isNetwork = false } = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
    this.isNetwork = isNetwork;
  }
}

export function getSafeErrorMessage(status, data) {
  if (
    data &&
    typeof data === 'object' &&
    typeof data.message === 'string' &&
    data.message.trim()
  ) {
    return data.message.trim();
  }

  switch (status) {
    case 400:
      return 'The request could not be processed due to invalid data.';
    case 401:
      return 'Invalid email or password.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource was not found.';
    case 409:
      return 'A conflict occurred with existing data.';
    case 429:
      return 'Too many attempts. Please wait a few moments and try again.';
    case 500:
    case 502:
    case 503:
    case 504:
      return 'The server encountered an error. Please try again later.';
    default:
      return `Request failed (${status}).`;
  }
}

function getConfiguredBaseOrigin(
  configuredBase = import.meta.env.VITE_API_BASE_URL || ''
) {
  const windowOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost:5173';

  if (!configuredBase) {
    return windowOrigin;
  }

  try {
    return new URL(configuredBase, windowOrigin).origin;
  } catch {
    return windowOrigin;
  }
}

export function validateApiRequestUrl(path, baseUrl = import.meta.env.VITE_API_BASE_URL || '') {
  if (!path || typeof path !== 'string' || !path.trim()) {
    throw new ApiError('Request destination must be a non-empty string.', {
      status: 0,
      code: 'INVALID_URL',
    });
  }

  const trimmed = path.trim();
  if (trimmed.startsWith('//') || trimmed.includes('\\')) {
    throw new ApiError('Unsupported API destination.', {
      status: 0,
      code: 'UNSUPPORTED_DESTINATION',
    });
  }

  const expectedOrigin = getConfiguredBaseOrigin(baseUrl);
  const baseHref = `${expectedOrigin}/`;

  let resolved;
  try {
    resolved = new URL(trimmed, baseHref);
  } catch {
    throw new ApiError('Request destination is not a valid URL.', {
      status: 0,
      code: 'INVALID_URL',
    });
  }

  if (resolved.origin !== expectedOrigin) {
    throw new ApiError('Cross-origin requests are not permitted.', {
      status: 0,
      code: 'CROSS_ORIGIN_FORBIDDEN',
    });
  }

  if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
    throw new ApiError('Unsupported URL protocol. Only HTTP and HTTPS are permitted.', {
      status: 0,
      code: 'UNSUPPORTED_PROTOCOL',
    });
  }

  if (resolved.pathname !== '/api' && !resolved.pathname.startsWith('/api/')) {
    throw new ApiError('API requests must be within /api/.', {
      status: 0,
      code: 'UNSUPPORTED_DESTINATION',
    });
  }

  return resolved;
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    validateApiRequestUrl(config.url || '', config.baseURL || '');

    const token = SessionStore.getToken();
    if (token && !config.headers?.Authorization) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    const contentType = String(response?.headers?.['content-type'] || '');
    if (typeof response?.data === 'string' && contentType.includes('text/html')) {
      return Promise.reject(
        new ApiError(
          'Backend API response is unavailable right now. Please try again shortly.',
          {
            status: response.status || 0,
            code: 'NON_JSON_RESPONSE',
            data: null,
            isNetwork: true,
          }
        )
      );
    }

    return response;
  },
  (error) => {
    if (error instanceof ApiError) {
      return Promise.reject(error);
    }

    if (
      axios.isCancel(error) ||
      error?.code === 'ERR_CANCELED' ||
      error?.name === 'AbortError' ||
      error?.name === 'CanceledError'
    ) {
      const cancelError = new Error('Request canceled.');
      cancelError.name = 'AbortError';
      cancelError.code = 'ERR_CANCELED';
      return Promise.reject(cancelError);
    }

    if (error?.response) {
      const status = error.response.status || 0;
      const data = error.response.data ?? null;
      const message = getSafeErrorMessage(status, data);
      const code =
        (data && typeof data === 'object' && typeof data.code === 'string' && data.code) ||
        `HTTP_${status}`;

      return Promise.reject(
        new ApiError(message, {
          status,
          code,
          data,
          isNetwork: false,
        })
      );
    }

    const isTimeout = error?.code === 'ECONNABORTED';
    return Promise.reject(
      new ApiError(
        'Unable to connect to the server. Please check your internet connection and try again.',
        {
          status: 0,
          code: isTimeout ? 'TIMEOUT_ERROR' : 'NETWORK_ERROR',
          data: null,
          isNetwork: true,
        }
      )
    );
  }
);

export function cleanQueryParams(rawParams = {}) {
  const params = {};
  for (const [key, value] of Object.entries(rawParams)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) continue;
      params[key] = trimmed;
    } else {
      params[key] = value;
    }
  }
  return params;
}

export default api;
