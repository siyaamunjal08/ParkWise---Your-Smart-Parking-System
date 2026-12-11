import api from './api';

const ALLOWED_VEHICLE_TYPES = new Set(['car', 'bike', 'ev']);

function buildVehiclePayload(raw = {}) {
  const payload = {};
  if (raw.label !== undefined) {
    payload.label = typeof raw.label === 'string' ? raw.label.trim() : '';
  }
  if (raw.registrationNumber !== undefined) {
    payload.registrationNumber = String(raw.registrationNumber)
      .trim()
      .replace(/\s+/g, ' ')
      .toUpperCase();
  }
  if (raw.type !== undefined) {
    const vt = String(raw.type).trim().toLowerCase();
    payload.type = ALLOWED_VEHICLE_TYPES.has(vt) ? vt : 'car';
  }
  return payload;
}

export async function getMyVehicles(config = {}) {
  const response = await api.get('/api/vehicles/me', config);
  return response.data;
}

export async function createVehicle(vehicleInput = {}, config = {}) {
  const payload = buildVehiclePayload(vehicleInput);
  const response = await api.post('/api/vehicles', payload, config);
  return response.data;
}

export async function updateVehicle(vehicleId, updates = {}, config = {}) {
  const payload = buildVehiclePayload(updates);
  const response = await api.patch(
    `/api/vehicles/${encodeURIComponent(vehicleId)}`,
    payload,
    config
  );
  return response.data;
}

export async function deleteVehicle(vehicleId, config = {}) {
  const response = await api.delete(
    `/api/vehicles/${encodeURIComponent(vehicleId)}`,
    config
  );
  return response.data;
}

export default Object.freeze({
  getMyVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
});
