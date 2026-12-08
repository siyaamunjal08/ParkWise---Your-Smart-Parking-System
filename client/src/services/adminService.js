import api, { cleanQueryParams } from './api';
import { buildLocationPayload, buildSlotPayload } from '../utils/validation';

const ALLOWED_LOCATION_STATUSES = new Set(['draft', 'active', 'closed', 'archived']);
const ALLOWED_SLOT_STATUSES = new Set(['enabled', 'maintenance', 'archived']);

export async function getAdminSummary(config = {}) {
  const response = await api.get('/api/admin/summary', config);
  return response.data;
}

export async function adminListLocations(filters = {}, config = {}) {
  const params = cleanQueryParams({
    status: filters.status,
    page: filters.page,
    limit: filters.limit,
  });
  const response = await api.get('/api/admin/locations', { ...config, params });
  return response.data;
}

export async function adminCreateLocation(data = {}, config = {}) {
  const payload = buildLocationPayload(data);
  const response = await api.post('/api/admin/locations', payload, config);
  return response.data;
}

export async function adminUpdateLocation(locationId, updates = {}, config = {}) {
  const payload = buildLocationPayload(updates);
  if (
    updates.status !== undefined &&
    ALLOWED_LOCATION_STATUSES.has(String(updates.status).trim())
  ) {
    payload.status = String(updates.status).trim();
  }
  const response = await api.patch(
    `/api/admin/locations/${encodeURIComponent(locationId)}`,
    payload,
    config
  );
  return response.data;
}

export async function adminListSlots(locationId, config = {}) {
  const response = await api.get(
    `/api/admin/locations/${encodeURIComponent(locationId)}/slots`,
    config
  );
  return response.data;
}

export async function adminCreateSlot(locationId, data = {}, config = {}) {
  const payload = buildSlotPayload(data);
  const response = await api.post(
    `/api/admin/locations/${encodeURIComponent(locationId)}/slots`,
    payload,
    config
  );
  return response.data;
}

export async function adminUpdateSlot(locationId, slotId, updates = {}, config = {}) {
  const payload = buildSlotPayload(updates);
  if (
    updates.serviceStatus !== undefined &&
    ALLOWED_SLOT_STATUSES.has(String(updates.serviceStatus).trim())
  ) {
    payload.serviceStatus = String(updates.serviceStatus).trim();
  }
  const response = await api.patch(
    `/api/admin/locations/${encodeURIComponent(locationId)}/slots/${encodeURIComponent(slotId)}`,
    payload,
    config
  );
  return response.data;
}

export async function adminListBookings(filters = {}, config = {}) {
  const params = cleanQueryParams({
    location: filters.location || filters.locationId,
    status: filters.status,
    page: filters.page,
    limit: filters.limit,
  });
  const response = await api.get('/api/admin/bookings', { ...config, params });
  return response.data;
}

export default Object.freeze({
  getAdminSummary,
  adminListLocations,
  adminCreateLocation,
  adminUpdateLocation,
  adminListSlots,
  adminCreateSlot,
  adminUpdateSlot,
  adminListBookings,
});
