import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import sln from '../slnApiClient';
import { transliterateTamilName } from '../utils/tamilTransliteration';
import {
  getEditableLocationSuggestions,
  getOfficialLocationOptions,
  hasLocationParents,
  LOCATION_FIELD_PARENTS,
  updateLocationFieldValue,
} from '../utils/administrativeLocationOptions';
import { toast } from '../utils/toast';
import { 
  PlusCircle, 
  Search, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  X, 
  AlertCircle, 
  Edit2, 
  Trash2, 
  ExternalLink,
  MessageSquareText,
  MapPin
} from 'lucide-react';

// Validation helpers
const MOBILE_REGEX = /^[6-9]\d{9}$/;
const LOCATION_FIELDS = [
  ['state', 'locationState'],
  ['district', 'locationDistrict'],
  ['taluk', 'locationTaluk'],
  ['revenueVillage', 'locationRevenueVillage'],
  ['villagePanchayat', 'locationVillagePanchayat'],
  ['landmark', 'locationLandmark'],
  ['streetLocality', 'locationStreetLocality'],
];

const validateMobile = (val) => {
  if (!val) return 'Mobile number is required';
  if (!/^\d+$/.test(val)) return 'Only digits allowed';
  if (!MOBILE_REGEX.test(val)) return 'Must be a 10-digit Indian number (starts with 6-9)';
  return '';
};

const SortIcon = ({ field, sortBy, sortOrder }) => {
  if (sortBy !== field) return <ArrowUpDown size={14} className="ml-1 text-slate-400" />;
  return sortOrder === 'asc'
    ? <ArrowUp size={14} className="ml-1 text-primary-600" />
    : <ArrowDown size={14} className="ml-1 text-primary-600" />;
};

const Customers = () => {
  const { t } = useTranslation();
  const [customers, setCustomers] = useState([]);
  const [customerDirectory, setCustomerDirectory] = useState([]);
  const [administrativeLocations, setAdministrativeLocations] = useState(null);
  const [administrativeLocationsError, setAdministrativeLocationsError] = useState(false);
  const [loading, setLoading] = useState(true);
  const customerFetchId = useRef(0);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Search / Sort / Pagination state
  const [search, setSearch] = useState('');
  const [customerType, setCustomerType] = useState('vehicle_owner');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const PAGE_SIZES = [10, 20, 30, 50, 100]
    .filter((size) => size <= totalRecords || totalRecords === 0)
    .concat(totalRecords > 0 && ![10, 20, 30, 50, 100].includes(totalRecords) ? totalRecords : [])
    .sort((a, b) => a - b);

  // Form State
  const [firstName, setFirstName] = useState('');
  const [initial, setInitial] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [relationType, setRelationType] = useState('S/O');
  const [mobile, setMobile] = useState('');
  const [altMobile, setAltMobile] = useState('');
  const [address, setAddress] = useState('');
  const [location, setLocation] = useState({});
  const updateLocationField = (field, value) => setLocation((current) => (
    updateLocationFieldValue(current, field, value, LOCATION_FIELDS)
  ));
  const [subRole, setSubRole] = useState('vehicle_owner');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const photoInputRef = useRef(null);
  const [lightboxUrl, setLightboxUrl] = useState('');
  const [showNameSuggestions, setShowNameSuggestions] = useState(false);
  const [activeNameSuggestion, setActiveNameSuggestion] = useState(-1);

  // Role check
  const role = localStorage.getItem('role');
  const canEditCustomers = ['admin', 'staff'].includes(role);
  const canCreateCustomers = role === 'admin';
  const canDeleteCustomers = role === 'admin';

  // Validation errors
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const fetchCustomers = useCallback(async () => {
    const fetchId = ++customerFetchId.current;
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      params.append('sortBy', sortBy);
      params.append('sortOrder', sortOrder);
      params.append('vehicleOwnersOnly', 'true');
      params.append('customerType', customerType);
      params.append('page', page);
      params.append('pageSize', pageSize);

      const { data } = await sln.get(`/customerDetails?${params.toString()}`);
      if (fetchId !== customerFetchId.current) return;
      if (Array.isArray(data)) {
        setCustomers(data);
        setTotalPages(1);
        setTotalRecords(data.length);
      } else {
        setCustomers(data.items || []);
        setTotalPages(data.meta?.totalPages || 1);
        setTotalRecords(data.meta?.totalRecords || 0);
      }
    } catch (error) {
      if (fetchId === customerFetchId.current) {
        console.error('Failed to fetch customers', error);
      }
    } finally {
      if (fetchId === customerFetchId.current) setLoading(false);
    }
  }, [search, customerType, sortBy, sortOrder, page, pageSize]);

  const handleCustomerTypeChange = (type) => {
    if (customerType === type) return;
    setCustomers([]);
    setLoading(true);
    setPage(1);
    setCustomerType(type);
  };

  useEffect(() => {
    setPage(1);
  }, [search, customerType, sortBy, sortOrder, pageSize]);

  useEffect(() => {
    if (totalRecords > 0 && !PAGE_SIZES.includes(pageSize)) {
      setPageSize(PAGE_SIZES[0]);
    }
  }, [totalRecords, pageSize, PAGE_SIZES]);

  const fetchCustomerDirectory = useCallback(async () => {
    try {
      const { data } = await sln.get('/customerDetails?includeLoanNumbers=false&sortBy=name&sortOrder=asc');
      setCustomerDirectory(data);
    } catch (error) {
      console.error('Failed to fetch customer directory', error);
    }
  }, []);

  useEffect(() => {
    const debounce = setTimeout(() => fetchCustomers(), 300);
    return () => clearTimeout(debounce);
  }, [fetchCustomers]);

  useEffect(() => {
    fetchCustomerDirectory();
  }, [fetchCustomerDirectory]);

  useEffect(() => {
    if (!showForm || administrativeLocations || administrativeLocationsError) return undefined;

    let active = true;
    import('../data/administrativeLocations.json')
      .then(({ default: directory }) => {
        if (active) setAdministrativeLocations(directory);
      })
      .catch((error) => {
        console.error('Failed to load official administrative locations', error);
        if (active) setAdministrativeLocationsError(true);
      });

    return () => {
      active = false;
    };
  }, [showForm, administrativeLocations, administrativeLocationsError]);

  const handleSortToggle = (field) => {
    if (sortBy === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!firstName.trim()) newErrors.firstName = 'First name is required';
    if (initial && !/^[A-Za-z]$/.test(initial)) newErrors.initial = 'Initial must be one letter';
    if (fatherName && !/^[\p{L}\p{M}]+(?:(?:\p{Zs}+|[-'])[\p{L}\p{M}]+)*$/u.test(fatherName.trim())) {
      newErrors.fatherName = t('invalidRelationName');
    }
    const mErr = validateMobile(mobile);
    if (mErr) newErrors.mobile = mErr;
    else if (customerDirectory.some((customer) => customer.mobile === mobile && customer._id !== editingId)) {
      newErrors.mobile = t('duplicateMobileNotice');
    }
    if (altMobile && !MOBILE_REGEX.test(altMobile)) {
      newErrors.altMobile = 'Must be a 10-digit Indian number';
    }
    if (!address.trim()) newErrors.address = 'Address is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      let customerRes = null;
      const payload = {
        firstName,
        initial,
        fatherName,
        relationType,
        mobile,
        altMobile,
        address,
        location,
        subRole,
      };
      if (editingId) {
        customerRes = (await sln.put(`/customerDetails/${editingId}`, payload)).data;
      } else {
        customerRes = (await sln.post('/customerDetails', payload)).data;
      }

      // If a photo file was selected, upload it
      if (photoFile && customerRes && customerRes._id) {
        const fd = new FormData();
        fd.append('photo', photoFile);
        try {
          await sln.post(`/customerDetails/${customerRes._id}/photo`, fd);
        } catch (uploadErr) {
          console.error('Photo upload failed', uploadErr);
        }
      }

      resetForm();
      fetchCustomers();
      fetchCustomerDirectory();
    } catch (error) {
      const msg = error.response?.data?.message || 'Error saving customer';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePhotoChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) {
      setPhotoFile(null);
      setPhotoPreview('');
      if (photoInputRef.current) photoInputRef.current.value = '';
      return;
    }
    setPhotoFile(f);
    const url = URL.createObjectURL(f);
    setPhotoPreview(url);
  };

  const handleDelete = async (id) => {
    if (!canDeleteCustomers) return;
    if (!window.confirm('Are you sure you want to delete this customer? This will also delete all associated loans and payments.')) return;

    try {
      await sln.delete(`/customerDetails/${id}`);
      toast.success('Customer deleted successfully');
      fetchCustomers();
      fetchCustomerDirectory();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error deleting customer');
    }
  };

  const handleEdit = (customer) => {
    const legacyNameMatch = customer.name?.match(/^([A-Za-z])\.?\s+(.+)$/);
    const legacyFirstName = legacyNameMatch?.[2].split(' ')[0] || '';
    setEditingId(customer._id);
    setFirstName(customer.firstName || legacyFirstName);
    setInitial(customer.initial || (legacyNameMatch?.[1] || ''));
    setFatherName(customer.fatherName || (legacyNameMatch ? legacyNameMatch[2].split(' ').slice(1).join(' ') : ''));
    setRelationType(customer.relationType || 'S/O');
    setMobile(customer.mobile);
    setAltMobile(customer.altMobile || '');
    setAddress(customer.address);
    setLocation(customer.location || {});
    setSubRole(customer.subRole === 'guarantor' ? 'guarantor' : 'vehicle_owner');
    setPhotoPreview(customer.photoUrl || '');
    setShowNameSuggestions(false);
    setActiveNameSuggestion(-1);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFirstName('');
    setInitial('');
    setFatherName('');
    setRelationType('S/O');
    setMobile('');
    setAltMobile('');
    setAddress('');
    setLocation({});
    setSubRole('vehicle_owner');
    setPhotoFile(null);
    setPhotoPreview('');
    setShowNameSuggestions(false);
    setActiveNameSuggestion(-1);
    setErrors({});
  };

  const handleMobileChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 10);
    setMobile(val);
    if (errors.mobile) {
      const error = validateMobile(val)
        || (customerDirectory.some((customer) => customer.mobile === val && customer._id !== editingId)
          ? t('duplicateMobileNotice')
          : '');
      setErrors((prev) => ({ ...prev, mobile: error }));
    }
  };

  const FieldError = ({ msg }) =>
    msg ? (
      <p className="flex items-center gap-1 text-xs text-red-500 mt-1">
        <AlertCircle size={12} /> {msg}
      </p>
    ) : null;

  const normalizedName = `${firstName} ${initial} ${fatherName}`.trim().toLowerCase();
  const nameSuggestions = normalizedName
    ? customerDirectory
        .filter((customer) => {
          if (editingId && customer._id === editingId) return false;
          const searchableName = [customer.firstName, customer.initial, customer.fatherName, customer.name]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return searchableName.includes(normalizedName);
        })
        .filter((customer, index, list) => index === list.findIndex((entry) => entry._id === customer._id))
        .slice(0, 6)
    : [];

  const selectNameSuggestion = (customer) => {
    const legacyMatch = customer.name?.match(/^([A-Za-z])\.?\s+(.+)$/);
    setFirstName(customer.firstName || (legacyMatch ? legacyMatch[2].split(' ')[0] : ''));
    setInitial(customer.initial || (legacyMatch ? legacyMatch[1] : ''));
    setFatherName(customer.fatherName || '');
    setRelationType(customer.relationType || 'S/O');
    setShowNameSuggestions(false);
    setActiveNameSuggestion(-1);
    if (errors.firstName) setErrors((prev) => ({ ...prev, firstName: '' }));
  };

  const handleNameSuggestionKeyDown = (e) => {
    if (!nameSuggestions.length) return;

    if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) {
      e.preventDefault();
      setShowNameSuggestions(true);
      setActiveNameSuggestion((prev) => (prev + 1) % nameSuggestions.length);
      return;
    }

    if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) {
      e.preventDefault();
      setShowNameSuggestions(true);
      setActiveNameSuggestion((prev) => (prev <= 0 ? nameSuggestions.length - 1 : prev - 1));
      return;
    }

    if (e.key === 'Enter' && activeNameSuggestion >= 0) {
      e.preventDefault();
      selectNameSuggestion(nameSuggestions[activeNameSuggestion]);
      return;
    }

    if (e.key === 'Escape') {
      setShowNameSuggestions(false);
      setActiveNameSuggestion(-1);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center p-10">
        <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Image lightbox modal */}
      {lightboxUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setLightboxUrl('')}>
          <div className="max-w-[95%] max-h-[95%] p-4" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setLightboxUrl('')} className="mb-2 text-white text-sm">Close ✕</button>
            <img src={lightboxUrl} alt="Full size" className="w-full h-full object-contain rounded" />
          </div>
        </div>
      )}
      {/* Form */}

      {/* Form */}
      {showForm && canEditCustomers && (
        <div className="card glass animate-in fade-in slide-in-from-top-4 duration-300">
          <h2 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 mb-4">
            {editingId ? 'Edit Customer' : t('addCustomer')}
          </h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4" noValidate>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('firstName')}</label>
              <input
                type="text"
                className={`input-field py-2 ${errors.firstName ? 'border-red-400 focus:ring-red-300' : ''}`}
                value={firstName}
                onChange={e => {
                  setFirstName(e.target.value);
                  if (errors.firstName) setErrors(p => ({ ...p, firstName: '' }));
                }}
                placeholder="e.g. Ravi"
              />
              <FieldError msg={errors.firstName} />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('initial')}</label>
              <input
                type="text"
                maxLength="1"
                className={`input-field py-2 ${errors.initial ? 'border-red-400 focus:ring-red-300' : ''}`}
                value={initial}
                onChange={e => setInitial(e.target.value.replace(/[^A-Za-z]/g, '').slice(0, 1).toUpperCase())}
                placeholder="e.g. R"
              />
              <FieldError msg={errors.initial} />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('relationship')}</label>
              <div className="grid grid-cols-[auto_1fr] gap-2">
                <select
                  className="input-field py-2"
                  value={relationType}
                  onChange={(e) => setRelationType(e.target.value)}
                  aria-label={t('relationship')}
                >
                  <option value="S/O">S/O</option>
                  <option value="W/O">W/O</option>
                  <option value="C/O">C/O</option>
                </select>
                <input
                  type="text"
                  className={`input-field py-2 ${errors.fatherName ? 'border-red-400 focus:ring-red-300' : ''}`}
                  value={fatherName}
                  onChange={e => {
                    setFatherName(e.target.value);
                    if (errors.fatherName) setErrors(p => ({ ...p, fatherName: '' }));
                  }}
                  placeholder={t('relationName')}
                  aria-label={t('relationName')}
                />
              </div>
              <FieldError msg={errors.fatherName} />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('mobileNumber')}</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-medium">+91</span>
                <input
                  type="tel"
                  className={`input-field py-2 pl-10 ${errors.mobile ? 'border-red-400 focus:ring-red-300' : ''}`}
                  value={mobile}
                  onChange={handleMobileChange}
                  placeholder="9876543210"
                  maxLength={10}
                />
              </div>
              <FieldError msg={errors.mobile} />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('altMobileOptional')}</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-medium">+91</span>
                <input
                  type="tel"
                  className={`input-field py-2 pl-10 ${errors.altMobile ? 'border-red-400 focus:ring-red-300' : ''}`}
                  value={altMobile}
                  onChange={(e) => setAltMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder={t('altMobileOptional')}
                  maxLength={10}
                />
              </div>
              <FieldError msg={errors.altMobile} />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('address')}</label>
              <input
                type="text"
                className={`input-field py-2 ${errors.address ? 'border-red-400 focus:ring-red-300' : ''}`}
                value={address}
                onChange={e => { setAddress(e.target.value); if (errors.address) setErrors(p => ({ ...p, address: '' })); }}
                placeholder="Full address"
              />
              <FieldError msg={errors.address} />
            </div>

            <fieldset className="rounded-lg border border-slate-200 p-4 md:col-span-3">
              <legend className="px-1 text-sm font-semibold text-slate-700">{t('locationHierarchy')}</legend>
              <p className="mb-3 text-xs leading-5 text-slate-500">{t('locationHierarchyHelp')}</p>
              {administrativeLocationsError && (
                <p className="mb-3 text-xs text-red-600">{t('locationDirectoryLoadFailed')}</p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {LOCATION_FIELDS.map(([field, labelKey]) => {
                  const parentFields = LOCATION_FIELD_PARENTS[field] || [];
                  const officialOptions = getOfficialLocationOptions(administrativeLocations, field, location);
                  const selectedOfficialName = officialOptions.find((name) => (
                    name.localeCompare(location[field] || '', 'en', { sensitivity: 'base' }) === 0
                  ));
                  const suggestions = getEditableLocationSuggestions(
                    administrativeLocations,
                    field,
                    customerDirectory,
                    location,
                    parentFields
                  );
                  const listId = `location-${field}`;
                  const directoryOnlyField = ['state', 'district', 'taluk'].includes(field);
                  const parentsSelected = hasLocationParents(field, location);
                  const selectPlaceholderKey = {
                    state: 'locationSelectState',
                    district: 'locationSelectDistrict',
                    taluk: 'locationSelectTaluk',
                  }[field] || 'locationChooseOfficial';

                  return (
                    <label key={field} className="block text-sm font-medium text-slate-700">
                      {t(labelKey)}
                      {(officialOptions.length > 0 || directoryOnlyField) && (
                        <select
                          className="input-field mt-1 bg-white py-2"
                          value={selectedOfficialName || ''}
                          disabled={!parentsSelected || (directoryOnlyField && officialOptions.length === 0)}
                          onChange={(event) => updateLocationField(field, event.target.value)}
                        >
                          <option value="">{t(selectPlaceholderKey)}</option>
                          {officialOptions.map((option) => (
                            <option key={option} value={option}>{option}</option>
                          ))}
                        </select>
                      )}
                      {!directoryOnlyField && (
                        <>
                          <input
                            type="text"
                            list={listId}
                            maxLength={field === 'streetLocality' || field === 'landmark' ? 160 : 120}
                            className={`input-field py-2 ${officialOptions.length > 0 ? 'mt-2' : 'mt-1'}`}
                            value={location[field] || ''}
                            disabled={!parentsSelected || Boolean(selectedOfficialName)}
                            placeholder={selectedOfficialName ? t('locationOfficialLocked') : t('locationEnterCustom')}
                            onChange={(event) => updateLocationField(field, event.target.value)}
                          />
                          <datalist id={listId}>
                            {suggestions.map((suggestion) => (
                              <option key={suggestion} value={suggestion} />
                            ))}
                          </datalist>
                        </>
                      )}
                      {!directoryOnlyField && officialOptions.length > 0 && (
                        <span className="mt-1 block text-xs font-normal text-slate-500">
                          {selectedOfficialName ? t('locationOfficialLocked') : t('locationCustomAllowed')}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('customerSubRole')}</label>
              <select
                className="input-field py-2 bg-white"
                value={subRole}
                onChange={(e) => setSubRole(e.target.value)}
              >
                <option value="vehicle_owner">{t('vehicleOwner')}</option>
                <option value="guarantor">{t('guarantor')}</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('photoOptional')}</label>
              <input
                id="customer-photo"
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="sr-only"
              />
              <div className="flex items-center gap-3">
                <label
                  htmlFor="customer-photo"
                  className="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t('chooseFile')}
                </label>
                <span className="truncate text-sm text-slate-500">
                  {photoFile?.name || t('noFileChosen')}
                </span>
              </div>
              {photoPreview && (
                <div className="mt-2 w-24 h-24 rounded overflow-hidden border">
                  <img src={photoPreview} alt="preview" className="w-full h-full object-cover" />
                </div>
              )}
            </div>

            <div className="md:col-span-3 flex justify-end gap-3 mt-2">
              <button type="button" onClick={resetForm} className="py-2 px-5 rounded-lg border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50">
                {t('cancel')}
              </button>
              <button type="submit" disabled={submitting} className="btn-primary w-auto py-2 px-6 shadow-sm">
                {submitting ? t('saving') : t('saveCustomer')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Actions Row */}
      <div className="flex flex-col sm:flex-row gap-3 items-center">
        <div className="flex-1 max-w-md w-full flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              className="input-field py-2 pl-9 pr-8 text-sm"
              placeholder={t('searchCustomer')}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <button
            onClick={() => fetchCustomers()}
            className="py-2 px-4 rounded-lg text-white bg-slate-800 hover:bg-slate-700 text-sm font-medium shadow-sm whitespace-nowrap transition-colors"
          >
            {t('search')}
          </button>
        </div>
        
        <div className="ml-auto flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
          <div className="flex w-full min-w-0 rounded-lg border border-slate-200 bg-white p-1 sm:w-auto" role="group" aria-label={t('customerSubRole')}>
            {['vehicle_owner', 'guarantor'].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => handleCustomerTypeChange(type)}
                aria-pressed={customerType === type}
                className={`min-w-0 flex-1 break-words rounded-md px-2 py-2 text-xs font-medium leading-tight transition-colors sm:px-3 sm:text-sm ${
                  customerType === type
                    ? 'bg-primary-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {t(type === 'vehicle_owner' ? 'customerTypeVehicleOwner' : 'customerTypeGuarantor')}
              </button>
            ))}
          </div>
          {canCreateCustomers && (
            <button
              onClick={() => { if (showForm) resetForm(); else setShowForm(true); }}
              className="btn-primary flex w-full min-w-0 items-center justify-center whitespace-normal break-words px-4 py-2 text-center leading-tight shadow-sm sm:h-10 sm:w-auto"
            >
              {showForm ? <X size={18} className="mr-2" /> : <PlusCircle size={18} className="mr-2" />}
              {showForm ? t('cancel') : t('addCustomer')}
            </button>
          )}
        </div>
      </div>

      {canEditCustomers && (
        <p className="text-xs text-slate-500">
          {t('manualSmsNotice')}
        </p>
      )}

      {/* Table */}
      <div className="card p-0 overflow-hidden shadow-sm border-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                <th className="w-20 p-4">{t('serialNumber')}</th>
                <th 
                  className="p-4 cursor-pointer hover:text-primary-600 transition-colors"
                  onClick={() => handleSortToggle('name')}
                >
                  <div className="flex items-center">
                    {t('name')}
                    <SortIcon field="name" sortBy={sortBy} sortOrder={sortOrder} />
                  </div>
                </th>
                <th className="p-4">{t('mobileNumber')}</th>
                <th className="p-4">{t('address')}</th>
                <th 
                  className="p-4 cursor-pointer hover:text-primary-600 transition-colors"
                  onClick={() => handleSortToggle('loanNumbers')}
                >
                  <div className="flex items-center">
                    {t('loanNumbers')}
                    <SortIcon field="loanNumbers" sortBy={sortBy} sortOrder={sortOrder} />
                  </div>
                </th>
                <th className="p-4 text-center">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-10 text-center text-slate-400">{t('noCustomersFound')}</td>
                </tr>
              ) : (
                customers.map((customer, index) => (
                  <tr
                    key={customer._id}
                    className="hover:bg-slate-50 transition-colors group"
                  >
                    <td className="p-4 text-sm text-slate-400 font-bold">{(page - 1) * pageSize + index + 1}</td>
                    <td className="p-4 font-bold text-slate-800 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center">
                        {customer.photoUrl ? (
                          <img
                            src={customer.photoUrl}
                            alt={customer.name}
                            className="w-full h-full object-cover cursor-pointer"
                            onClick={() => setLightboxUrl(customer.photoUrl)}
                          />
                        ) : (
                          <div className="text-slate-400 text-xs">{t('noPhoto')}</div>
                        )}
                      </div>
                      <div className="truncate max-w-[200px]">
                        <div className="truncate">{customer.name}</div>
                        <div className="text-xs text-slate-500 font-normal truncate mt-0.5" title={transliterateTamilName(customer.name)}>
                          {transliterateTamilName(customer.name)}
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-sm">
                      <div>{customer.mobile}</div>
                      {customer.duplicateMobile && (
                        <div className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-amber-700" title={t('duplicateMobileNotice')}>
                          <AlertCircle size={12} /> {t('duplicateMobileNotice')}
                        </div>
                      )}
                      {customer.altMobile && (
                        <div className="text-[10px] text-slate-400 font-medium">{t('alt')}: {customer.altMobile}</div>
                      )}
                    </td>
                    <td className="p-4 text-sm text-slate-600 max-w-xs truncate">
                      <div className="truncate" title={customer.address}>{customer.address}</div>
                      {customer.address && (
                        <div className="text-xs text-slate-400 mt-0.5 truncate" title={transliterateTamilName(customer.address)}>
                          {transliterateTamilName(customer.address)}
                        </div>
                      )}
                      {customer.location && LOCATION_FIELDS.some(([field]) => customer.location[field]) && (
                        <div className="mt-1 truncate text-xs text-slate-500" title={LOCATION_FIELDS
                          .map(([field]) => customer.location[field])
                          .filter(Boolean)
                          .join(', ')}>
                          {LOCATION_FIELDS
                            .map(([field]) => customer.location[field])
                            .filter(Boolean)
                            .join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {customer.loanNumbers && customer.loanNumbers.length > 0 ? (
                          customer.loanNumbers.map((loanObj) => (
                            <Link 
                              key={`${loanObj.role}-${loanObj.hpNumber}`}
                              to={`/loans?hpNumber=${encodeURIComponent(loanObj.hpNumber)}`}
                              title={`${loanObj.role === 'guarantor' ? t('guarantor') : t('vehicleOwner')} · ${loanObj.hpNumber}`}
                              aria-label={`${loanObj.role === 'guarantor' ? t('guarantor') : t('vehicleOwner')} · ${loanObj.hpNumber}`}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
                                loanObj.role === 'guarantor'
                                  ? 'bg-violet-50 text-violet-800 border-violet-200 hover:bg-violet-100 focus-visible:ring-violet-500'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 focus-visible:ring-emerald-500'
                              }`}
                            >
                              <span className={`rounded px-1 text-white ${
                                loanObj.role === 'guarantor' ? 'bg-violet-700' : 'bg-emerald-700'
                              }`}>
                                {loanObj.role === 'guarantor' ? 'G' : 'O'}
                              </span>
                              {loanObj.hpNumber}
                              <ExternalLink size={12} strokeWidth={2.5} className="ml-1 shrink-0" />
                            </Link>
                          ))
                        ) : (
                          <span className="text-slate-300 text-[10px]">{t('noActiveLoans')}</span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-center gap-2">
                        {customer.lastLocation?.latitude != null && customer.lastLocation?.longitude != null && (
                          <a
                            href={`https://www.google.com/maps?q=${customer.lastLocation.latitude},${customer.lastLocation.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Last location: ${customer.lastLocation.capturedAt ? new Date(customer.lastLocation.capturedAt).toLocaleString() : 'Captured'}`}
                            aria-label={`View last location for ${customer.name}`}
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition-all"
                          >
                            <MapPin size={16} />
                          </a>
                        )}
                        {canEditCustomers && (
                          <a
                            href={`sms:+91${customer.mobile}?body=${encodeURIComponent(t('customerSmsTemplate', { name: customer.name }))}`}
                            aria-label={t('sendSmsTo', { name: customer.name })}
                            title={t('composeSms')}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-all"
                          >
                            <MessageSquareText size={16} />
                          </a>
                        )}
                        {canEditCustomers && <button 
                          onClick={() => handleEdit(customer)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition-all"
                        >
                          <Edit2 size={16} />
                        </button>}
                        {canDeleteCustomers && (
                          <button 
                            onClick={() => handleDelete(customer._id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 py-3 bg-white border border-t-0 border-slate-100 rounded-b-xl">
          <div className="text-sm text-slate-600">
            {t('showing')} {(customers.length > 0 ? (page - 1) * pageSize + 1 : 0)}
            {' - '}
            {(customers.length > 0 ? (page - 1) * pageSize + customers.length : 0)}
            {' '}{t('of')}{' '}
            {totalRecords}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center justify-between gap-2 sm:justify-start">
              <button
                onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                disabled={page <= 1}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                {t('previous')}
              </button>
              <span className="text-sm text-slate-600">{t('page')} {page} {t('of')} {totalPages}</span>
              <button
                onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={page >= totalPages}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                {t('next')}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 text-sm text-slate-700 sm:justify-start">
              <label htmlFor="customer-page-size" className="font-medium text-slate-600">{t('customersPerPage')}</label>
              <select
                id="customer-page-size"
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="page-size-select"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Customers;
