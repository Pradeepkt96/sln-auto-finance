const LOCATION_FIELDS = [
  'state',
  'district',
  'taluk',
  'revenueVillage',
  'villagePanchayat',
  'landmark',
  'streetLocality',
];

const normalizeCustomerLocation = (location) => {
  if (location === undefined) return undefined;
  if (!location || typeof location !== 'object' || Array.isArray(location)) {
    throw new TypeError('Location must be an object');
  }

  const normalized = {};
  for (const field of LOCATION_FIELDS) {
    const value = location[field];
    if (value === undefined || value === null || value === '') continue;
    if (typeof value !== 'string') {
      throw new TypeError(`Location ${field} must be a string`);
    }

    const trimmedValue = value.trim();
    const maxLength = field === 'streetLocality' || field === 'landmark' ? 160 : 120;
    if (trimmedValue.length > maxLength) {
      throw new RangeError(`Location ${field} must be at most ${maxLength} characters`);
    }
    if (trimmedValue) normalized[field] = trimmedValue;
  }

  return normalized;
};

module.exports = { LOCATION_FIELDS, normalizeCustomerLocation };
