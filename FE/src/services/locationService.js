import api, { cleanQueryParams } from './api';

export async function getLocations(filters = {}, config = {}) {
  const params = cleanQueryParams({
    q: filters.q,
    city: filters.city,
    area: filters.area,
    page: filters.page,
    limit: filters.limit,
  });
  const response = await api.get('/api/locations', { ...config, params });
  return response.data;
}

export async function getLocationById(locationId, config = {}) {
  const response = await api.get(
    `/api/locations/${encodeURIComponent(locationId)}`,
    config
  );
  return response.data;
}

export async function getLocationSlots(locationId, filters = {}, config = {}) {
  const params = cleanQueryParams({
    zone: filters.zone,
    status: filters.status,
  });
  const response = await api.get(
    `/api/locations/${encodeURIComponent(locationId)}/slots`,
    { ...config, params }
  );
  return response.data;
}

export async function getRecommendations(locationId, filters = {}, config = {}) {
  const params = cleanQueryParams({
    vehicleType: filters.vehicleType,
    maxPricePerHourPaise: filters.maxPricePerHourPaise,
    zone: filters.zone,
  });
  const response = await api.get(
    `/api/locations/${encodeURIComponent(locationId)}/recommendations`,
    { ...config, params }
  );
  return response.data;
}

export default Object.freeze({
  getLocations,
  getLocationById,
  getLocationSlots,
  getRecommendations,
});
