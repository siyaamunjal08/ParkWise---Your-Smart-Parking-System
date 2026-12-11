// Pure formatting & pricing helpers ported from public/js/utils.js and public/js/booking.js

const VEHICLE_TYPE_LABELS = {
  car: 'Car',
  bike: 'Bike / 2-Wheeler',
  ev: 'Electric Vehicle (EV)',
};

const ZONE_LABELS = {
  A: 'Zone A — Premium',
  B: 'Zone B — Standard',
  C: 'Zone C — Economy',
};

/**
 * Format integer paise into Indian Rupee display (e.g. 2000 -> "₹20.00").
 */
export function formatPaiseToRupees(paise) {
  const value = Number(paise);
  if (!Number.isFinite(value) || value < 0) return '₹0.00';
  return `₹${(value / 100).toFixed(2)}`;
}

/**
 * Format an ISO date string as a readable date (e.g. "08 Aug 2026").
 */
function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format an ISO date string as a 12-hour clock time (e.g. "10:30 AM").
 */
export function formatTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Format an ISO date string as combined date and time (e.g. "08 Aug 2026, 10:30 AM").
 */
export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return `${formatDate(isoString)}, ${formatTime(isoString)}`;
}

/**
 * Format a duration in hours into a human-readable string (e.g. 1.5 -> "1 hr 30 min").
 */
export function formatDuration(hours) {
  const numericHours = Number(hours);
  if (!Number.isFinite(numericHours) || numericHours <= 0) return '—';
  const wholeHours = Math.floor(numericHours);
  const minutes = Math.round((numericHours - wholeHours) * 60);

  if (wholeHours === 0) return `${minutes} min`;
  if (minutes === 0) return `${wholeHours} hr`;
  return `${wholeHours} hr ${minutes} min`;
}

/**
 * Return a human-readable label for a vehicleType ("car" | "bike" | "ev").
 */
export function getVehicleTypeLabel(type) {
  if (!type) return '';
  const normalized = String(type).trim().toLowerCase();
  if (VEHICLE_TYPE_LABELS[normalized]) {
    return VEHICLE_TYPE_LABELS[normalized];
  }
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

/**
 * Return the display name for a zone ID ("A" | "B" | "C").
 */
export function getZoneLabel(zone) {
  if (!zone) return 'Zone —';
  const normalized = String(zone).trim().toUpperCase();
  return ZONE_LABELS[normalized] ?? `Zone ${normalized}`;
}

/**
 * Calculate estimated booking total strictly using integer paise.
 */
export function calculateEstimatedPaise(pricePerHourPaise, durationHours) {
  const price = Number(pricePerHourPaise);
  const hours = Number(durationHours);
  if (!Number.isSafeInteger(price) || price < 0) return 0;
  if (!Number.isSafeInteger(hours) || hours <= 0) return 0;
  return price * hours;
}
