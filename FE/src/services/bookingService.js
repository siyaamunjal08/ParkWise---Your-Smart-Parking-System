import api, { cleanQueryParams } from './api';

export function createRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const r = Math.floor(Math.random() * 16);
    const v = char === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function createBooking(bookingInput = {}, config = {}) {
  // Never send server-derived fields (user, price, startTime, endTime, totalPaise, status)
  const payload = {
    locationId: String(bookingInput.locationId || '').trim(),
    slotId: String(bookingInput.slotId || '').trim(),
    vehicleNumber: String(bookingInput.vehicleNumber || '')
      .trim()
      .replace(/\s+/g, ' ')
      .toUpperCase(),
    vehicleType: String(bookingInput.vehicleType || '').trim().toLowerCase(),
    durationHours: Number(bookingInput.durationHours),
    requestId: String(bookingInput.requestId || createRequestId()).trim(),
  };

  const response = await api.post('/api/bookings', payload, config);
  return response.data;
}

export async function getMyBookings(filters = {}, config = {}) {
  const params = cleanQueryParams({
    status: filters.status,
    search: filters.search,
    q: filters.q,
    sort: filters.sort,
    page: filters.page,
    limit: filters.limit,
  });
  const response = await api.get('/api/bookings/me', { ...config, params });
  return response.data;
}

export async function cancelBooking(bookingId, config = {}) {
  const response = await api.patch(
    `/api/bookings/${encodeURIComponent(bookingId)}/cancel`,
    undefined,
    config
  );
  return response.data;
}

export default Object.freeze({
  createRequestId,
  createBooking,
  getMyBookings,
  cancelBooking,
});
