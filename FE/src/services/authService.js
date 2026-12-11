import api from './api';

export async function register({ name, email, phone, password } = {}, config = {}) {
  // Strict allowlist matching ALLOWED_REGISTRATION_FIELDS on server
  const payload = {
    name: typeof name === 'string' ? name.trim() : '',
    email: typeof email === 'string' ? email.trim().toLowerCase() : '',
    phone: typeof phone === 'string' ? phone.trim() : '',
    password: typeof password === 'string' ? password : '',
  };
  const response = await api.post('/api/auth/register', payload, config);
  return response.data;
}

export async function login({ email, password } = {}, config = {}) {
  const payload = {
    email: typeof email === 'string' ? email.trim().toLowerCase() : '',
    password: typeof password === 'string' ? password : '',
  };
  const response = await api.post('/api/auth/login', payload, config);
  return response.data;
}

export async function getProfile(config = {}) {
  const response = await api.get('/api/auth/me', config);
  return response.data;
}

export default Object.freeze({
  register,
  login,
  getProfile,
});
