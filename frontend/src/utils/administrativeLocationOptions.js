export const LOCATION_FIELD_PARENTS = {
  state: [],
  district: ['state'],
  taluk: ['state', 'district'],
  revenueVillage: ['state', 'district', 'taluk'],
  villagePanchayat: ['state', 'district', 'taluk', 'revenueVillage'],
  landmark: ['state', 'district', 'taluk', 'revenueVillage'],
  streetLocality: ['state', 'district', 'taluk', 'revenueVillage'],
};

const sameLocationName = (left, right) => (
  typeof left === 'string'
  && typeof right === 'string'
  && left.localeCompare(right, 'en', { sensitivity: 'base' }) === 0
);

export const sortLocationNames = (names) => {
  const uniqueNames = new Map();
  names.forEach((name) => {
    if (typeof name !== 'string' || !name.trim()) return;
    const trimmedName = name.trim();
    const key = trimmedName.toLocaleLowerCase('en');
    if (!uniqueNames.has(key)) uniqueNames.set(key, trimmedName);
  });

  return [...uniqueNames.values()].sort((left, right) => (
    left.localeCompare(right, 'en', { sensitivity: 'base' })
  ));
};

const matchesParentLocations = (candidate, location, parentFields) => (
  parentFields.every((field) => (
    !location[field] || sameLocationName(candidate?.[field], location[field])
  ))
);

export const hasLocationParents = (field, location) => (
  (LOCATION_FIELD_PARENTS[field] || []).every((parent) => Boolean(location[parent]))
);

const normalizePanchayatMapping = (mapping) => ({
  ...mapping,
  revenueVillage: mapping.village,
  villagePanchayat: mapping.panchayat,
});

export const updateLocationFieldValue = (location, field, value, orderedFields) => {
  const fieldIndex = orderedFields.findIndex(([locationField]) => locationField === field);
  const next = { ...location, [field]: value };
  if (fieldIndex < 0) return next;

  orderedFields.slice(fieldIndex + 1).forEach(([dependentField]) => {
    next[dependentField] = '';
  });
  return next;
};

export const getOfficialLocationOptions = (directory, field, location) => {
  if (!directory || !hasLocationParents(field, location)) return [];

  let names = [];

  if (field === 'state') {
    names = directory.states.map(({ name }) => name);
  } else if (field === 'district') {
    names = directory.districts
      .filter((district) => matchesParentLocations(district, location, ['state']))
      .map(({ name }) => name);
  } else if (field === 'taluk') {
    names = directory.subdistricts
      .filter((subdistrict) => matchesParentLocations(subdistrict, location, ['state', 'district']))
      .map(({ name }) => name);
  } else if (field === 'revenueVillage') {
    names = directory.villages
      .filter((village) => matchesParentLocations(village, location, ['state', 'district', 'taluk']))
      .map(({ name }) => name);
  } else if (field === 'villagePanchayat') {
    names = (directory.villagePanchayatMappings || [])
      .filter((mapping) => matchesParentLocations(
        normalizePanchayatMapping(mapping),
        location,
        LOCATION_FIELD_PARENTS.villagePanchayat
      ))
      .map(({ panchayat }) => panchayat);
  }

  return sortLocationNames(names);
};

export const getEditableLocationSuggestions = (
  directory,
  field,
  customerDirectory,
  location,
  parentFields
) => {
  const directoryNames = customerDirectory
    .filter((customer) => matchesParentLocations(customer.location, location, parentFields))
    .map((customer) => customer.location?.[field]);
  const officialNames = getOfficialLocationOptions(directory, field, location);

  return sortLocationNames(directoryNames)
    .filter((name) => !officialNames.some((officialName) => sameLocationName(name, officialName)));
};
