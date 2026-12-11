// Validation & Admin Payload Helpers ported from public/js/validation.js & public/js/admin.js

// ── Layer 1: Regex Patterns & Pure Rules ──────────────────────
const PATTERNS = Object.freeze({
  EMAIL: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  PHONE: /^(\+91[\s-]?)?[6-9]\d{9}$/,
  VEHICLE_NUMBER: /^[A-Z]{2}[\s-]?[0-9]{2}[\s-]?[A-Z]{1,3}[\s-]?[0-9]{4}$/,
  NAME: /^[a-zA-Z\s'-]+$/,
  PASSWORD_STRONG: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
});

const toText = (value) => (value === null || value === undefined ? '' : String(value));

const ruleRequired = (value, fieldLabel = 'This field') => {
  const valid = toText(value).trim() !== '';
  return { valid, error: valid ? '' : `${fieldLabel} is required.` };
};

const ruleMinLength = (value, min, fieldLabel = 'This field') => {
  const valid = toText(value).trim().length >= min;
  return {
    valid,
    error: valid ? '' : `${fieldLabel} must be at least ${min} characters.`,
  };
};

const ruleMaxLength = (value, max, fieldLabel = 'This field') => {
  const valid = toText(value).trim().length <= max;
  return {
    valid,
    error: valid ? '' : `${fieldLabel} must not exceed ${max} characters.`,
  };
};

const rulePattern = (value, pattern, errorMessage) => {
  const valid = pattern.test(toText(value).trim());
  return { valid, error: valid ? '' : errorMessage };
};

const ruleMatch = (value, matchValue, fieldLabel = 'Fields') => {
  const valid = toText(value) === toText(matchValue);
  return {
    valid,
    error: valid ? '' : `${fieldLabel} do not match.`,
  };
};

const ruleRange = (value, min, max, fieldLabel = 'Value') => {
  const num = Number(value);
  const valid = !Number.isNaN(num) && num >= min && num <= max;
  return {
    valid,
    error: valid ? '' : `${fieldLabel} must be between ${min} and ${max}.`,
  };
};

const runRules = (rules) => {
  for (const result of rules) {
    if (!result.valid) return result;
  }
  return { valid: true, error: '' };
};

// ── Layer 2: Field Validators ─────────────────────────────────

export const validateName = (value) =>
  runRules([
    ruleRequired(value, 'Name'),
    ruleMinLength(value, 2, 'Name'),
    ruleMaxLength(value, 100, 'Name'),
    rulePattern(
      value,
      PATTERNS.NAME,
      'Name must contain letters and spaces only.'
    ),
  ]);

export const validateEmail = (value) =>
  runRules([
    ruleRequired(value, 'Email'),
    rulePattern(
      value,
      PATTERNS.EMAIL,
      'Enter a valid email address (e.g. name@example.com).'
    ),
  ]);

export const validatePhone = (value) =>
  runRules([
    ruleRequired(value, 'Phone'),
    rulePattern(
      toText(value).replace(/[\s\-()]/g, ''),
      PATTERNS.PHONE,
      'Enter a valid 10-digit Indian mobile number (e.g. 9876543210).'
    ),
  ]);

export const validatePassword = (value) =>
  runRules([
    ruleRequired(value, 'Password'),
    ruleMinLength(value, 8, 'Password'),
    ruleMaxLength(value, 64, 'Password'),
    rulePattern(
      value,
      PATTERNS.PASSWORD_STRONG,
      'Password must contain at least one uppercase letter, one lowercase letter, and one number.'
    ),
  ]);

export const validateLoginPassword = (value) =>
  runRules([
    ruleRequired(value, 'Password'),
    ruleMinLength(value, 8, 'Password'),
  ]);

export const validateConfirmPassword = (value, passwordValue) =>
  runRules([
    ruleRequired(value, 'Confirm Password'),
    ruleMatch(value, passwordValue, 'Passwords'),
  ]);

export const validateVehicleNumber = (value) => {
  const normalised = toText(value).trim().toUpperCase();
  return runRules([
    ruleRequired(normalised, 'Vehicle number'),
    rulePattern(
      normalised,
      PATTERNS.VEHICLE_NUMBER,
      'Enter a valid Indian vehicle number (e.g. MH12AB1234).'
    ),
  ]);
};

export const validateDuration = (value) => {
  const required = ruleRequired(toText(value), 'Duration');
  if (!required.valid) return required;

  return runRules([ruleRange(value, 1, 24, 'Duration')]);
};

export const validateSlotSelection = (value) =>
  runRules([ruleRequired(value, 'Slot selection')]);

export const validateVehicleType = (value) => {
  const accepted = ['car', 'bike', 'ev'];
  const valid = accepted.includes(value);
  return {
    valid,
    error: valid ? '' : 'Please select a valid vehicle type.',
  };
};

// ── Layer 3: Form Validators ──────────────────────────────────

export const validateRegisterForm = (data = {}) => {
  const errors = {};

  const nameResult = validateName(data.name);
  const emailResult = validateEmail(data.email);
  const phoneResult = validatePhone(data.phone);
  const passResult = validatePassword(data.password);
  const confirmResult = validateConfirmPassword(
    data.confirmPassword,
    data.password
  );

  if (!nameResult.valid) errors.name = nameResult.error;
  if (!emailResult.valid) errors.email = emailResult.error;
  if (!phoneResult.valid) errors.phone = phoneResult.error;
  if (!passResult.valid) errors.password = passResult.error;
  if (!confirmResult.valid) errors.confirmPassword = confirmResult.error;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
};

export const validateLoginForm = (data = {}) => {
  const errors = {};

  const emailResult = validateEmail(data.email);
  const passResult = validateLoginPassword(data.password);

  if (!emailResult.valid) errors.email = emailResult.error;
  if (!passResult.valid) errors.password = passResult.error;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
};

export const validateBookingForm = (data = {}) => {
  const errors = {};

  const slotResult = validateSlotSelection(data.slotId);
  const typeResult = validateVehicleType(data.vehicleType);
  const vehicleResult = validateVehicleNumber(data.vehicleNumber);
  const durResult = validateDuration(data.durationHours);

  if (!slotResult.valid) errors.slotId = slotResult.error;
  if (!typeResult.valid) errors.vehicleType = typeResult.error;
  if (!vehicleResult.valid) errors.vehicleNumber = vehicleResult.error;
  if (!durResult.valid) errors.durationHours = durResult.error;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
};

// ── Admin Helpers & Strict Field Allowlists (from public/js/admin.js) ──

export const ALLOWED_LOCATION_FIELDS = new Set([
  'name',
  'category',
  'address',
  'city',
  'area',
  'contactPhone',
  'latitude',
  'longitude',
  'facilities',
]);

export const ALLOWED_SLOT_FIELDS = new Set([
  'code',
  'zone',
  'floor',
  'vehicleType',
  'pricePerHourPaise',
  'distanceFromEntry',
  'features',
]);

export const ALLOWED_CATEGORIES = new Set(['mall', 'hospital', 'office', 'other']);
export const ALLOWED_VEHICLE_TYPES = new Set(['car', 'bike', 'ev']);

export const KNOWN_FACILITY_OPTIONS = [
  { value: 'cctv', label: 'CCTV Surveillance' },
  { value: 'ev-charging', label: 'EV Charging' },
  { value: 'covered', label: 'Covered Parking' },
  { value: 'valet', label: 'Valet Service' },
  { value: 'disabled-access', label: 'Disabled Access' },
  { value: 'security-guard', label: '24/7 Security Guard' },
];

export const KNOWN_FACILITY_VALUES = new Set(
  KNOWN_FACILITY_OPTIONS.map((opt) => opt.value)
);

export const KNOWN_SLOT_FEATURE_OPTIONS = [
  { value: 'covered', label: 'Covered' },
  { value: 'ev-charging', label: 'EV Charging' },
  { value: 'disabled-accessible', label: 'Disabled Accessible' },
  { value: 'wide-space', label: 'Extra Wide Space' },
];

export const KNOWN_SLOT_FEATURE_VALUES = new Set(
  KNOWN_SLOT_FEATURE_OPTIONS.map((opt) => opt.value)
);

/**
 * Preserve custom DB items outside known UI checkboxes when saving edits.
 */
export function mergePreservedItems(existingList, checkedList, knownSet) {
  const preserved = (Array.isArray(existingList) ? existingList : []).filter(
    (item) =>
      typeof item === 'string' &&
      item.trim() &&
      !knownSet.has(item.trim().toLowerCase())
  );
  const checked = (Array.isArray(checkedList) ? checkedList : [])
    .map((item) => String(item).trim())
    .filter(Boolean);
  return Array.from(new Set([...preserved, ...checked]));
}

/**
 * Validate latitude and longitude (allows (0, 0); rejects NaN/out-of-bounds).
 */
export function validateCoordinates(lat, lng) {
  const latEmpty = lat === '' || lat === null || lat === undefined;
  const lngEmpty = lng === '' || lng === null || lng === undefined;
  if (latEmpty && lngEmpty) {
    return { valid: true, lat: undefined, lng: undefined };
  }
  if (latEmpty !== lngEmpty) {
    return {
      valid: false,
      error: 'Both latitude and longitude are required when specifying coordinates.',
    };
  }

  const parsedLat = parseFloat(lat);
  const parsedLng = parseFloat(lng);

  if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
    return {
      valid: false,
      error: 'Latitude must be a valid number between -90 and 90.',
    };
  }

  if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
    return {
      valid: false,
      error: 'Longitude must be a valid number between -180 and 180.',
    };
  }

  return { valid: true, lat: parsedLat, lng: parsedLng };
}

/**
 * Convert Rupee decimal string/number to integer paise.
 */
export function convertRupeesToPaise(rupeeVal) {
  if (rupeeVal === '' || rupeeVal === null || rupeeVal === undefined) {
    return { valid: true, paise: undefined };
  }

  const str = String(rupeeVal).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return {
      valid: false,
      error:
        'Price must be a valid positive amount with up to 2 decimal places (e.g. 50 or 45.50).',
    };
  }

  const parsed = parseFloat(str);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { valid: false, error: 'Price cannot be negative.' };
  }

  return { valid: true, paise: Math.round(parsed * 100) };
}

/**
 * Construct strict Location payload containing only ALLOWED_LOCATION_FIELDS.
 */
export function buildLocationPayload(raw = {}) {
  const payload = {};
  if (raw.name !== undefined) payload.name = String(raw.name).trim();
  if (raw.category !== undefined) {
    const cat = String(raw.category).trim().toLowerCase();
    payload.category = ALLOWED_CATEGORIES.has(cat) ? cat : 'other';
  }
  if (raw.address !== undefined) payload.address = String(raw.address).trim();
  if (raw.city !== undefined) payload.city = String(raw.city).trim();
  if (raw.area !== undefined) payload.area = String(raw.area).trim();
  if (raw.contactPhone !== undefined) {
    payload.contactPhone = String(raw.contactPhone).trim();
  }

  if (raw.latitude !== undefined && raw.latitude !== null && raw.latitude !== '') {
    const lat = parseFloat(raw.latitude);
    if (Number.isFinite(lat)) payload.latitude = lat;
  }
  if (
    raw.longitude !== undefined &&
    raw.longitude !== null &&
    raw.longitude !== ''
  ) {
    const lng = parseFloat(raw.longitude);
    if (Number.isFinite(lng)) payload.longitude = lng;
  }

  if (Array.isArray(raw.facilities)) {
    payload.facilities = raw.facilities
      .map((f) => String(f).trim())
      .filter(Boolean);
  }

  for (const key of Object.keys(payload)) {
    if (!ALLOWED_LOCATION_FIELDS.has(key)) {
      delete payload[key];
    }
  }

  return payload;
}

/**
 * Construct strict Slot payload containing only ALLOWED_SLOT_FIELDS.
 */
export function buildSlotPayload(raw = {}) {
  const payload = {};
  if (raw.code !== undefined) {
    payload.code = String(raw.code).trim().toUpperCase();
  }
  if (raw.zone !== undefined) {
    payload.zone = String(raw.zone).trim().toUpperCase();
  }
  if (raw.floor !== undefined && raw.floor !== '') {
    const floorNum = parseInt(raw.floor, 10);
    if (Number.isInteger(floorNum)) payload.floor = floorNum;
  }
  if (raw.vehicleType !== undefined) {
    const vt = String(raw.vehicleType).trim().toLowerCase();
    payload.vehicleType = ALLOWED_VEHICLE_TYPES.has(vt) ? vt : 'car';
  }
  if (
    raw.pricePerHourPaise !== undefined &&
    Number.isInteger(raw.pricePerHourPaise)
  ) {
    payload.pricePerHourPaise = raw.pricePerHourPaise;
  }
  if (raw.distanceFromEntry !== undefined && raw.distanceFromEntry !== '') {
    const dist = parseFloat(raw.distanceFromEntry);
    if (Number.isFinite(dist)) payload.distanceFromEntry = dist;
  }
  if (Array.isArray(raw.features)) {
    payload.features = raw.features
      .map((f) => String(f).trim())
      .filter(Boolean);
  }

  for (const key of Object.keys(payload)) {
    if (!ALLOWED_SLOT_FIELDS.has(key)) {
      delete payload[key];
    }
  }

  return payload;
}
