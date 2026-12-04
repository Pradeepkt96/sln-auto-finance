import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import sln from '../slnApiClient';
import { formatDate, toDisplayInputDate, parseDisplayDate } from '../utils/dateUtils';
import { transliterateTamilName } from '../utils/tamilTransliteration';
import { toast } from '../utils/toast';
import {
  PlusCircle,
  Info,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  Table as TableIcon,
  CalendarDays,
  CheckCircle2,
  XCircle,
  RefreshCcw,
  HandCoins,
  ChevronDown as ChevronDownIcon,
  AlertCircle,
  Edit2,
  Trash2,
  LoaderCircle,
} from 'lucide-react';

const STATUS_OPTIONS = ['active', 'closed', 'reloan', 'collection'];

const STATUS_STYLES = {
  active: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', icon: <CheckCircle2 size={12} />, labelKey: 'statusActive' },
  closed: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', icon: <XCircle size={12} />, labelKey: 'statusClosed' },
  reloan: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', icon: <RefreshCcw size={12} />, labelKey: 'statusReloan' },
  collection: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', icon: <HandCoins size={14} strokeWidth={2.5} />, labelKey: 'statusCollection' },
};

const VEHICLE_REGEX = /^[A-Z]{2}[0-9]{2}[A-Z]{1,3}[0-9]{4}$/;

const calculateAutoEmi = (amount, rate, installmentCount) => {
  if (!amount || !rate || !installmentCount) return '';
  const principal = parseFloat(amount);
  const monthlyRate = parseFloat(rate) / 100;
  const count = parseInt(installmentCount, 10);
  if (!principal || !count) return '';
  const emi = (principal * monthlyRate) + principal / count;
  const roundedEmi = Math.round(emi / 100) * 100;
  return Number.isNaN(roundedEmi) ? '' : roundedEmi.toFixed(2);
};

const SortIcon = ({ field, sortBy, sortOrder }) => {
  if (sortBy !== field) return <ArrowUpDown size={13} className="ml-1 text-slate-400" />;
  return sortOrder === 'asc'
    ? <ArrowUp size={13} className="ml-1 text-primary-600" />
    : <ArrowDown size={13} className="ml-1 text-primary-600" />;
};

const Loans = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loans, setLoans] = useState([]);
  const [vehicleMakeDirectory, setVehicleMakeDirectory] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOptionsLoading, setFormOptionsLoading] = useState(false);
  const [formOptionsError, setFormOptionsError] = useState('');
  const formOptionsLoaded = useRef(false);
  const initialLoansFetch = useRef(true);
  const [lightboxUrl, setLightboxUrl] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [reloanSourceId, setReloanSourceId] = useState(null);
  const [reloanDialogLoan, setReloanDialogLoan] = useState(null);
  const [reloanHpNumber, setReloanHpNumber] = useState('');
  const [expandedGuarantorId, setExpandedGuarantorId] = useState(null);
  const [deleteDialogLoan, setDeleteDialogLoan] = useState(null);
  const [deletingLoanId, setDeletingLoanId] = useState(null);

  // Search / Filter / Sort / Pagination
  const [searchHpNumber, setSearchHpNumber] = useState(() => (searchParams.get('hpNumber') || '').replace(/\D/g, ''));
  const [searchHpaDate, setSearchHpaDate] = useState('');
  const [searchCustomer, setSearchCustomer] = useState('');
  const [searchVehicle, setSearchVehicle] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [sortBy, setSortBy] = useState('hpNumber');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const PAGE_SIZES = [10, 20, 30, 50, 100]
    .filter((size) => size <= totalRecords || totalRecords === 0)
    .concat(totalRecords > 0 && ![10, 20, 30, 50, 100].includes(totalRecords) ? totalRecords : [])
    .sort((a, b) => a - b);

  // Inline status change
  const [changingStatus, setChangingStatus] = useState(null);
  const [activePickerId, setActivePickerId] = useState(null);
  const dropdownRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setActivePickerId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Profile info
  const role = localStorage.getItem('role');
  const canEditLoans = ['admin', 'staff'].includes(role);
  const canCreateLoans = role === 'admin';
  const canDeleteLoans = role === 'admin';
  const canUpdateLoanStatus = canEditLoans;

  // Form State — Loan
  const [hpNumber, setHpNumber] = useState('');
  const [customerRef, setCustomerRef] = useState('');
  const [guarantorRef, setGuarantorRef] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [interestRate, setInterestRate] = useState('2');
  const [installments, setInstallments] = useState('');
  const [emiAmount, setEmiAmount] = useState('');
  const [emiManuallyEdited, setEmiManuallyEdited] = useState(false);
  const [hpaDate, setHpaDate] = useState('');
  const hpaDatePickerRef = useRef(null);

  // Form State — Vehicle
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [make, setMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [color, setColor] = useState('');
  const [showMakeSuggestions, setShowMakeSuggestions] = useState(false);
  const [activeMakeSuggestion, setActiveMakeSuggestion] = useState(-1);

  // Validation
  const [errors, setErrors] = useState({});

  const autoEmi = calculateAutoEmi(loanAmount, interestRate, installments);

  useEffect(() => {
    const autoValue = calculateAutoEmi(loanAmount, interestRate, installments);
    if (!emiManuallyEdited || reloanSourceId !== null) setEmiAmount(autoValue);
  }, [loanAmount, interestRate, installments, emiManuallyEdited, reloanSourceId]);

  const localizeCustomerRecord = useCallback((customer) => {
    if (!customer) return customer;

    return {
      ...customer,
      name: i18n.language === 'ta' ? transliterateTamilName(customer.name) : customer.name,
    };
  }, [i18n.language]);

  const fetchCustomers = useCallback(async () => {
    try {
      const { data } = await sln.get('/customerDetails?includeLoanNumbers=false&sortBy=name&sortOrder=asc');
      setCustomers(data.map(localizeCustomerRecord));
      return true;
    } catch (error) {
      console.error('Failed to fetch customers', error);
      return false;
    }
  }, [localizeCustomerRecord]);

  const fetchLoans = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (searchHpNumber) params.append('hpNumber', searchHpNumber);
      if (searchHpaDate) params.append('hpaDate', searchHpaDate);
      if (searchCustomer) params.append('customer', searchCustomer);
      if (searchVehicle) params.append('vehicleNumber', searchVehicle);
      if (filterStatus) params.append('status', filterStatus);
      params.append('sortBy', sortBy);
      params.append('sortOrder', sortOrder);
      params.append('page', page);
      params.append('pageSize', pageSize);

      const { data } = await sln.get(`/loans?${params.toString()}`);
      const loansData = Array.isArray(data) ? data : data.items || [];
      setLoans(loansData.map((loan) => ({
        ...loan,
        customerReference: localizeCustomerRecord(loan.customerReference),
        guarantorReference: localizeCustomerRecord(loan.guarantorReference),
      })));
      if (!Array.isArray(data) && data.meta) {
        setTotalPages(data.meta.totalPages || 1);
        setTotalRecords(data.meta.totalRecords || loansData.length);
      } else {
        setTotalPages(1);
        setTotalRecords(loansData.length);
      }
    } catch (error) {
      console.error('Failed to fetch loans', error);
    } finally {
      setLoading(false);
    }
  }, [localizeCustomerRecord, searchHpNumber, searchHpaDate, searchCustomer, searchVehicle, filterStatus, sortBy, sortOrder, page, pageSize]);

  const fetchVehicleMakeDirectory = useCallback(async () => {
    try {
      const { data } = await sln.get('/loans/vehicle-makes');
      const uniqueMakes = data
        .map((makeName) => makeName?.trim())
        .filter(Boolean)
        .filter((value, index, list) => index === list.findIndex((entry) => entry.toLowerCase() === value.toLowerCase()));
      setVehicleMakeDirectory(uniqueMakes);
      return true;
    } catch (error) {
      console.error('Failed to fetch vehicle makes', error);
      return false;
    }
  }, []);

  const loadFormOptions = useCallback(async () => {
    if (formOptionsLoaded.current || formOptionsLoading) return;

    setFormOptionsLoading(true);
    setFormOptionsError('');
    try {
      const results = await Promise.all([fetchCustomers(), fetchVehicleMakeDirectory()]);
      formOptionsLoaded.current = results.every(Boolean);
      if (!formOptionsLoaded.current) {
        setFormOptionsError('Could not load form options. Please try again.');
      }
    } finally {
      setFormOptionsLoading(false);
    }
  }, [fetchCustomers, fetchVehicleMakeDirectory, formOptionsLoading]);

  useEffect(() => {
    if (formOptionsLoaded.current) fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    const debounce = setTimeout(() => {
      initialLoansFetch.current = false;
      fetchLoans();
    }, initialLoansFetch.current ? 0 : 300);
    return () => clearTimeout(debounce);
  }, [fetchLoans]);

  useEffect(() => {
    setPage(1);
  }, [searchHpNumber, searchHpaDate, searchCustomer, searchVehicle, filterStatus, sortBy, sortOrder, pageSize]);

  useEffect(() => {
    if (totalRecords > 0 && !PAGE_SIZES.includes(pageSize)) {
      setPageSize(PAGE_SIZES[0]);
    }
  }, [totalRecords, pageSize, PAGE_SIZES]);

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
    if (!/^\d+$/.test(String(hpNumber)) || !Number.isSafeInteger(Number(hpNumber)) || Number(hpNumber) <= 0) {
      newErrors.hpNumber = t('hpNumberIntegerOnly');
    }
    if (!vehicleNumber) {
      newErrors.vehicleNumber = 'Vehicle number is required';
    } else if (!VEHICLE_REGEX.test(vehicleNumber.toUpperCase())) {
      newErrors.vehicleNumber = 'Format: TN24BB3313';
    }
    if (!make.trim()) newErrors.make = 'Make is required';
    if (!vehicleModel.trim()) newErrors.vehicleModel = 'Model is required';
    if (!hpaDate) {
      newErrors.hpaDate = 'HPA Date is required';
    } else if (!parseDisplayDate(hpaDate)) {
      newErrors.hpaDate = 'Enter a valid date (dd/mm/yyyy)';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const resetForm = () => {
    setHpNumber(''); setCustomerRef(''); setGuarantorRef(''); setLoanAmount(''); setInterestRate('2');
    setInstallments(''); setEmiAmount(''); setEmiManuallyEdited(false);
    setVehicleNumber(''); setMake(''); setVehicleModel(''); setColor('');
    setHpaDate('');
    setShowMakeSuggestions(false);
    setActiveMakeSuggestion(-1);
    setErrors({});
    setEditingId(null);
    setReloanSourceId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    const isoHpaDate = parseDisplayDate(hpaDate); // convert dd/mm/yyyy → yyyy-mm-dd
    const payload = {
      hpNumber: Number(hpNumber),
      customerReference: customerRef,
      guarantorReference: guarantorRef || null,
      vehicleNumber: vehicleNumber.toUpperCase(),
      make,
      vehicleModel,
      color,
      loanAmount: Number(loanAmount),
      interestRate: Number(interestRate),
      installments: Number(installments),
      emiAmount: emiAmount !== '' ? Number(emiAmount) : Number(autoEmi),
      hpaDate: isoHpaDate,
      ...(reloanSourceId !== null ? { reloanFrom: reloanSourceId } : {}),
    };

    try {
      if (editingId) {
        await sln.put(`/loans/${editingId}`, payload);
      } else {
        await sln.post('/loans', payload);
      }

      const savedReloan = reloanSourceId !== null;
      resetForm();
      fetchLoans();
      if (formOptionsLoaded.current) {
        fetchCustomers();
        fetchVehicleMakeDirectory();
      }
      toast.success(savedReloan ? t('reloanSavedSuccessfully') : 'Loan saved successfully');
    } catch (error) {
      console.error('Failed to save loan', error);
      toast.error(error.response?.data?.message || 'Error saving loan');
    }
  };

  const handleDelete = (loan) => {
    if (!canDeleteLoans) return;
    setDeleteDialogLoan(loan);
  };

  const confirmDeleteLoan = async () => {
    if (!deleteDialogLoan || deletingLoanId) return;
    const loanId = deleteDialogLoan._id;
    setDeletingLoanId(loanId);
    try {
      await sln.delete(`/loans/${loanId}`);
      setDeleteDialogLoan(null);
      toast.success('Loan deleted successfully');
      fetchLoans();
      if (formOptionsLoaded.current) {
        fetchCustomers();
        fetchVehicleMakeDirectory();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error deleting loan');
    } finally {
      setDeletingLoanId(null);
    }
  };

  const handleEdit = (loan) => {
    setEditingId(loan._id);
    setReloanSourceId(null);
    setHpNumber(loan.hpNumber);
    setCustomerRef(loan.customerReference?._id || '');
    setGuarantorRef(loan.guarantorReference?._id || '');
    setLoanAmount(loan.loanAmount);
    setInterestRate(loan.interestRate);
    setInstallments(loan.installments);
    setEmiAmount(loan.emiAmount);
    setEmiManuallyEdited(true);
    setVehicleNumber(loan.vehicleNumber);
    setMake(loan.make);
    setVehicleModel(loan.vehicleModel);
    setColor(loan.color);
    setHpaDate(toDisplayInputDate(loan.hpaDate));
    setShowMakeSuggestions(false);
    setActiveMakeSuggestion(-1);
    setShowForm(true);
    loadFormOptions();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStatusChange = async (loan, newStatus) => {
    if (newStatus === 'reloan') {
      if (loan.hasActiveReloan) {
        toast.warning(t('activeReloanExists'));
        return;
      }
      setReloanDialogLoan(loan);
      setReloanHpNumber('');
      return;
    }

    setChangingStatus(loan._id);
    try {
      const { data } = await sln.put(`/loans/${loan._id}/status`, { status: newStatus });
      setLoans(prev => prev.map(l => l._id === loan._id ? { ...l, status: data.status } : l));
      toast.success('Status updated successfully');
    } catch (error) {
      const msg = error.response?.data?.message || error.message || 'Failed to update status';
      toast.error(`Error ${error.response?.status || ''}: ${msg}`);
    } finally {
      setChangingStatus(null);
    }
  };

  const startReloan = () => {
    if (!reloanDialogLoan) return;
    if (reloanDialogLoan.hasActiveReloan) {
      setReloanDialogLoan(null);
      toast.warning(t('activeReloanExists'));
      return;
    }

    const newHpNumber = reloanHpNumber.trim();
    if (!newHpNumber) {
      toast.error(t('reloanHpNumberRequired'));
      return;
    }
    if (!/^\d+$/.test(newHpNumber) || !Number.isSafeInteger(Number(newHpNumber)) || Number(newHpNumber) <= 0) {
      toast.error(t('hpNumberIntegerOnly'));
      return;
    }
    if (Number(newHpNumber) === Number(reloanDialogLoan.hpNumber)) {
      toast.error(t('reloanHpNumberMustChange'));
      return;
    }

    const loan = reloanDialogLoan;
    setReloanDialogLoan(null);
    setReloanHpNumber('');
    setEditingId(null);
    setReloanSourceId(loan._id);
    setHpNumber(Number(newHpNumber));
    setCustomerRef(loan.customerReference?._id || '');
    setGuarantorRef(loan.guarantorReference?._id || '');
    setLoanAmount(loan.loanAmount);
    setInterestRate(loan.interestRate);
    setInstallments(loan.installments);
    setEmiAmount(loan.emiAmount);
    setEmiManuallyEdited(false);
    setVehicleNumber(loan.vehicleNumber);
    setMake(loan.make);
    setVehicleModel(loan.vehicleModel);
    setColor(loan.color);
    setHpaDate(toDisplayInputDate(loan.hpaDate));
    setShowMakeSuggestions(false);
    setActiveMakeSuggestion(-1);
    setShowForm(true);
    loadFormOptions();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const FieldError = ({ msg }) =>
    msg ? (
      <p className="flex items-center gap-1 text-xs text-red-500 mt-1">
        <AlertCircle size={11} /> {msg}
      </p>
    ) : null;

  const handleVehicleNumberChange = (e) => {
    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    setVehicleNumber(val);
    if (errors.vehicleNumber) setErrors(p => ({ ...p, vehicleNumber: '' }));
  };

  // Auto-insert slashes to keep dd/mm/yyyy format as the user types
  const handleHpaDateChange = (e) => {
    let raw = e.target.value.replace(/[^0-9]/g, ''); // digits only
    if (raw.length > 8) raw = raw.slice(0, 8);
    let formatted = raw;
    if (raw.length > 4) formatted = raw.slice(0, 2) + '/' + raw.slice(2, 4) + '/' + raw.slice(4);
    else if (raw.length > 2) formatted = raw.slice(0, 2) + '/' + raw.slice(2);
    setHpaDate(formatted);
    if (errors.hpaDate) setErrors(p => ({ ...p, hpaDate: '' }));
  };

  // Auto-insert slashes for mm/yyyy
  const handleModelChange = (e) => {
    let raw = e.target.value.replace(/[^0-9]/g, '');
    if (raw.length > 6) raw = raw.slice(0, 6);
    let formatted = raw;
    if (raw.length > 2) formatted = raw.slice(0, 2) + '/' + raw.slice(2);
    setVehicleModel(formatted);
    if (errors.vehicleModel) setErrors(p => ({ ...p, vehicleModel: '' }));
  };

  const normalizedMake = make.trim().toLowerCase();
  const makeSuggestions = normalizedMake
    ? vehicleMakeDirectory
        .filter((value) => value.toLowerCase().includes(normalizedMake))
        .slice(0, 6)
    : [];

  const selectMakeSuggestion = (value) => {
    setMake(value);
    setShowMakeSuggestions(false);
    setActiveMakeSuggestion(-1);
    if (errors.make) setErrors((prev) => ({ ...prev, make: '' }));
  };

  const handleMakeSuggestionKeyDown = (e) => {
    if (!makeSuggestions.length) return;

    if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) {
      e.preventDefault();
      setShowMakeSuggestions(true);
      setActiveMakeSuggestion((prev) => (prev + 1) % makeSuggestions.length);
      return;
    }

    if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) {
      e.preventDefault();
      setShowMakeSuggestions(true);
      setActiveMakeSuggestion((prev) => (prev <= 0 ? makeSuggestions.length - 1 : prev - 1));
      return;
    }

    if (e.key === 'Enter' && activeMakeSuggestion >= 0) {
      e.preventDefault();
      selectMakeSuggestion(makeSuggestions[activeMakeSuggestion]);
      return;
    }

    if (e.key === 'Escape') {
      setShowMakeSuggestions(false);
      setActiveMakeSuggestion(-1);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-10 text-primary-700" role="status" aria-live="polite">
        <LoaderCircle size={36} className="animate-spin" aria-hidden="true" />
        <span className="text-sm font-medium">{t('loadingLoans')}</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Image lightbox modal */}
      {lightboxUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setLightboxUrl('')}>
          <div className="max-w-[95%] max-h-[95%] p-4" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setLightboxUrl('')} className="mb-2 text-white text-sm">{t('close')} ✕</button>
            <img src={lightboxUrl} alt="Full size" className="w-full h-full object-contain rounded" />
          </div>
        </div>
      )}
      {reloanDialogLoan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setReloanDialogLoan(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reloan-dialog-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                <RefreshCcw size={19} />
              </span>
              <div>
                <h2 id="reloan-dialog-title" className="text-lg font-bold text-slate-900">
                  {t('reloanDialogTitle')}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {t('reloanDialogDescription', { hpNumber: reloanDialogLoan.hpNumber })}
                </p>
              </div>
            </div>
            <label htmlFor="reloan-hp-number" className="mb-1 block text-sm font-medium text-slate-700">
              {t('loanNumber')}
            </label>
            <input
              id="reloan-hp-number"
              type="text"
              autoFocus
              className="input-field py-2"
              placeholder={t('reloanHpNumberPlaceholder')}
              value={reloanHpNumber}
              inputMode="numeric"
              onChange={(event) => setReloanHpNumber(event.target.value.replace(/\D/g, ''))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') startReloan();
                if (event.key === 'Escape') setReloanDialogLoan(null);
              }}
            />
            <p className="mt-2 text-xs text-slate-500">{t('reloanDialogNewRecordNotice')}</p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReloanDialogLoan(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={startReloan}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                {t('continue')}
              </button>
            </div>
          </div>
        </div>
      )}
      {deleteDialogLoan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => {
            if (deletingLoanId === null) setDeleteDialogLoan(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-loan-dialog-title"
            aria-describedby="delete-loan-dialog-description"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                <Trash2 size={19} />
              </span>
              <div>
                <h2 id="delete-loan-dialog-title" className="text-lg font-bold text-slate-900">
                  {t('deleteLoanTitle')}
                </h2>
                <p id="delete-loan-dialog-description" className="mt-1 text-sm leading-5 text-slate-600">
                  {t('deleteLoanConfirmation', { hpNumber: deleteDialogLoan.hpNumber })}
                </p>
              </div>
            </div>
            <div className="rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {t('deleteLoanWarning')}
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={deletingLoanId !== null}
                onClick={() => setDeleteDialogLoan(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={deletingLoanId !== null}
                onClick={confirmDeleteLoan}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deletingLoanId !== null && <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />}
                {deletingLoanId !== null ? t('deletingLoan') : t('deleteLoan')}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Form */}

      {/* Form */}
      {showForm && canEditLoans && (
        <div className="card glass animate-in fade-in slide-in-from-top-4 duration-300 border-t-4 border-t-primary-500">
          <h2 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 mb-6">
            {reloanSourceId !== null ? t('reloanTitle') : editingId ? 'Edit Loan' : t('createLoan')}
          </h2>
          {reloanSourceId !== null && (
            <div className="mb-5 space-y-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900" role="status">
              <p>{t('reloanOnlyLoanInfoNotice')}</p>
              {loans.find((loan) => loan._id === reloanSourceId)?.guarantorReference && (
                <p className="font-medium">{t('reloanGuarantorNotice')}</p>
              )}
            </div>
          )}
          {formOptionsLoading && (
            <div className="mb-4 flex items-center gap-2 text-sm text-primary-700" role="status">
              <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
              Loading customer and vehicle options...
            </div>
          )}
          {formOptionsError && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
              <span>{formOptionsError}</span>
              <button type="button" onClick={loadFormOptions} className="font-semibold underline">
                Retry
              </button>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-6">

            {/* Loan Info */}
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">{t('loanDetails')}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('loanNumber')}</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    className="input-field py-2"
                    value={hpNumber}
                    onChange={e => setHpNumber(e.target.value.replace(/\D/g, ''))}
                    required
                  />
                  <FieldError msg={errors.hpNumber} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('loanDate')}</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="dd/mm/yyyy"
                      maxLength={10}
                      className={`input-field py-2 font-mono tracking-wider flex-1 ${errors.hpaDate ? 'border-red-400 focus:ring-red-300' : ''}`}
                      value={hpaDate}
                      onChange={handleHpaDateChange}
                    />
                    {/* Hidden native date picker triggered by calendar icon */}
                    <input
                      type="date"
                      ref={hpaDatePickerRef}
                      style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 1, height: 1 }}
                      tabIndex={-1}
                      onChange={(e) => {
                        if (e.target.value) {
                          setHpaDate(toDisplayInputDate(e.target.value));
                          if (errors.hpaDate) setErrors(p => ({ ...p, hpaDate: '' }));
                        }
                      }}
                    />
                    <button
                      type="button"
                      title="Pick from calendar"
                      onClick={() => { try { hpaDatePickerRef.current?.showPicker(); } catch { hpaDatePickerRef.current?.click(); } }}
                      className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-primary-600 hover:border-primary-300 hover:bg-primary-50 transition-all"
                    >
                      <CalendarDays size={16} />
                    </button>
                  </div>
                  <FieldError msg={errors.hpaDate} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('vehicleOwner')}</label>
                  <select className="input-field py-2 bg-white"
                    value={customerRef} onChange={e => setCustomerRef(e.target.value)} required
                    disabled={reloanSourceId !== null}>
                    <option value="">{t('selectCustomer')}</option>
                    {customers.filter(c => c._id !== guarantorRef).map(c => (
                      <option key={c._id} value={c._id}>{c.name} — {c.mobile}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('guarantor')}</label>
                  <select className="input-field py-2 bg-white"
                    value={guarantorRef} onChange={e => setGuarantorRef(e.target.value)}
                    disabled={reloanSourceId !== null}>
                    <option value="">{t('noGuarantor')}</option>
                    {customers.filter(c => c._id !== customerRef).map(c => (
                      <option key={c._id} value={c._id}>{c.name} — {c.mobile}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('loanAmount')} (₹)</label>
                  <input type="number" className="input-field py-2"
                    value={loanAmount} onChange={e => setLoanAmount(e.target.value)} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('interestRate')} (%)</label>
                  <input type="number" step="0.1" className="input-field py-2"
                    value={interestRate} onChange={e => setInterestRate(e.target.value)} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('installments')}</label>
                  <input type="number" className="input-field py-2"
                    value={installments} onChange={e => setInstallments(e.target.value)} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('emiAmount')}</label>
                  <input type="number" step="0.01" className="input-field py-2"
                    value={emiAmount}
                    onChange={e => { setEmiAmount(e.target.value); setEmiManuallyEdited(true); }}
                    placeholder={t('autoCalculated')}
                    disabled={reloanSourceId !== null} />
                </div>
              </div>
            </div>

            {/* Vehicle Info */}
            <div className="border-t border-slate-100 pt-5">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">{t('vehicleDetails')}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('vehicleNumber')}</label>
                  <input
                    type="text"
                    className={`input-field py-2 font-mono tracking-widest ${errors.vehicleNumber ? 'border-red-400 focus:ring-red-300' : ''}`}
                    value={vehicleNumber}
                    onChange={handleVehicleNumberChange}
                    placeholder="TN24BB3313"
                    maxLength={10}
                    disabled={reloanSourceId !== null}
                  />
                  <FieldError msg={errors.vehicleNumber} />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('vehicleMake')}</label>
                  <div className="relative">
                    <input
                      type="text"
                      className={`input-field py-2 ${errors.make ? 'border-red-400 focus:ring-red-300' : ''}`}
                      value={make}
                      onChange={e => {
                        setMake(e.target.value);
                        setShowMakeSuggestions(true);
                        setActiveMakeSuggestion(-1);
                        if (errors.make) setErrors(p => ({ ...p, make: '' }));
                      }}
                      disabled={reloanSourceId !== null}
                      onFocus={() => {
                        setShowMakeSuggestions(true);
                        setActiveMakeSuggestion(-1);
                      }}
                      onBlur={() => setTimeout(() => {
                        setShowMakeSuggestions(false);
                        setActiveMakeSuggestion(-1);
                      }, 150)}
                      onKeyDown={handleMakeSuggestionKeyDown}
                      placeholder="e.g. Honda"
                      autoComplete="off"
                    />
                    {showMakeSuggestions && makeSuggestions.length > 0 && (
                      <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
                        {makeSuggestions.map((value, index) => (
                          <button
                            key={value}
                            type="button"
                            className={`block w-full px-3 py-2 text-left text-sm font-medium transition ${
                              activeMakeSuggestion === index
                                ? 'bg-primary-50 text-primary-900'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                            onMouseEnter={() => setActiveMakeSuggestion(index)}
                            onMouseDown={() => selectMakeSuggestion(value)}
                          >
                            {value}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <FieldError msg={errors.make} />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('vehicleModel')}</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    className={`input-field py-2 ${errors.vehicleModel ? 'border-red-400 focus:ring-red-300' : ''}`}
                    value={vehicleModel}
                    onChange={handleModelChange}
                    placeholder="mm/yyyy"
                    maxLength={7}
                    disabled={reloanSourceId !== null}
                  />
                  <FieldError msg={errors.vehicleModel} />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" onClick={resetForm} className="py-2 px-5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors text-sm font-medium">
                {t('cancel')}
              </button>
              <button type="submit" className="btn-primary w-auto py-2 px-8">
                {formOptionsLoading
                  ? <><LoaderCircle size={16} className="mr-2 inline animate-spin" />Loading...</>
                  : (reloanSourceId !== null
                    ? t('saveReloan')
                    : editingId ? 'Update Loan' : t('createLoan'))}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search & Filter & Create */}
      <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              inputMode="numeric"
              className="input-field py-2 pl-8 pr-8 text-xs h-full"
              placeholder={t('searchLoanNo')}
              value={searchHpNumber}
              onChange={e => setSearchHpNumber(e.target.value.replace(/\D/g, ''))}
            />
            {searchHpNumber && (
              <button onClick={() => setSearchHpNumber('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X size={14} />
              </button>
            )}
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              className="input-field py-2 pl-8 pr-8 text-xs h-full"
              placeholder={t('searchLoanDate')}
              value={searchHpaDate}
              onChange={e => setSearchHpaDate(e.target.value)}
            />
            {searchHpaDate && (
              <button onClick={() => setSearchHpaDate('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X size={14} />
              </button>
            )}
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              className="input-field py-2 pl-8 pr-8 text-xs h-full"
              placeholder={t('searchCustomer')}
              value={searchCustomer}
              onChange={e => setSearchCustomer(e.target.value)}
            />
            {searchCustomer && (
              <button onClick={() => setSearchCustomer('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X size={14} />
              </button>
            )}
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              className="input-field py-2 pl-8 pr-8 text-xs h-full"
              placeholder={t('searchVehicle')}
              value={searchVehicle}
              onChange={e => setSearchVehicle(e.target.value)}
            />
            {searchVehicle && (
              <button onClick={() => setSearchVehicle('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X size={14} />
              </button>
            )}
          </div>
          <button
            onClick={() => fetchLoans()}
            className="py-2 px-4 rounded-lg text-white bg-slate-800 hover:bg-slate-700 text-sm font-medium shadow-sm flex items-center justify-center w-full transition-colors"
          >
            {t('search')}
          </button>
          {canCreateLoans && <button
            onClick={() => {
              if (showForm) resetForm();
              else {
                setShowForm(true);
                loadFormOptions();
              }
            }}
            className="btn-primary w-full flex items-center justify-center py-2 px-4 shadow-sm"
          >
            {showForm ? <X size={16} className="mr-2" /> : <PlusCircle size={16} className="mr-2" />}
            {showForm ? t('cancel') : t('createLoan')}
          </button>}
        </div>
      </div>



      {/* Loans Table */}
      <div className="card p-0 overflow-hidden shadow-sm border-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1250px] text-left border-collapse table-fixed">
            <colgroup>
              <col className="w-[8%]" />
              <col className="w-[9%]" />
              <col className="w-[21%]" />
              <col className="w-[19%]" />
              <col className="w-[19%]" />
              <col className="w-[12%]" />
              <col className="w-[12%]" />
            </colgroup>
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                <th
                  className="p-4 cursor-pointer hover:text-primary-600 transition-colors"
                  onClick={() => handleSortToggle('hpNumber')}
                >
                  <div className="flex items-center">
                    {t('hpNumber')}
                    <SortIcon field="hpNumber" sortBy={sortBy} sortOrder={sortOrder} />
                  </div>
                </th>
                <th
                  className="p-4 cursor-pointer hover:text-primary-600 transition-colors"
                  onClick={() => handleSortToggle('hpaDate')}
                >
                  <div className="flex items-center">
                    {t('loanDate')}
                    <SortIcon field="hpaDate" sortBy={sortBy} sortOrder={sortOrder} />
                  </div>
                </th>
                <th
                  className="p-4 cursor-pointer hover:text-primary-600 transition-colors"
                  onClick={() => handleSortToggle('customerReference')}
                >
                  <div className="flex items-center">
                    {t('customerMobileName')}
                    <SortIcon field="customerReference" sortBy={sortBy} sortOrder={sortOrder} />
                  </div>
                </th>
                <th className="p-4">{t('vehicleNumber')}</th>
                <th
                  className="p-4 cursor-pointer hover:text-primary-600 transition-colors"
                  onClick={() => handleSortToggle('loanAmount')}
                >
                  <div className="flex items-center">
                    {t('loanInfo')}
                    <SortIcon field="loanAmount" sortBy={sortBy} sortOrder={sortOrder} />
                  </div>
                </th>
                <th
                  className="p-4 cursor-pointer hover:text-primary-600 transition-colors"
                  onClick={() => handleSortToggle('status')}
                >
                  <div className="flex items-center">
                    {t('status')}
                    <SortIcon field="status" sortBy={sortBy} sortOrder={sortOrder} />
                  </div>
                </th>
                <th className="p-4 text-center">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loans.length === 0 ? (
                <tr><td colSpan="7" className="p-10 text-center text-slate-400">{t('noLoansFound')}</td></tr>
              ) : (
                loans.map(loan => (
                  <tr
                    key={loan._id}
                    className="hover:bg-slate-50 transition-colors group"
                  >
                    <td className="p-4 align-top">
                      <span className="bg-slate-100 text-slate-700 px-2 py-1 rounded text-sm font-mono tracking-wide">{loan.hpNumber}</span>
                    </td>
                    <td className="p-4 align-top">
                      <div className="text-sm text-slate-600">{formatDate(loan.hpaDate)}</div>
                    </td>
                    <td className="p-4 align-top">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center">
                          {loan.customerReference?.photoUrl ? (
                            <img
                              src={loan.customerReference.photoUrl}
                              alt={loan.customerReference?.name}
                              className="w-full h-full object-cover cursor-pointer"
                              onClick={() => setLightboxUrl(loan.customerReference.photoUrl)}
                            />
                          ) : (
                            <div className="text-slate-400 text-xs">{t('noPhoto')}</div>
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1">
                            <span className="rounded bg-emerald-700 px-1 text-[9px] font-bold text-white">O</span>
                            <span className="text-[10px] font-semibold text-slate-400">{t('vehicleOwner')}</span>
                          </div>
                          <div className="font-bold text-slate-800">{loan.customerReference?.name}</div>
                          <div className="text-xs text-slate-500">+91 {loan.customerReference?.mobile}</div>
                          {loan.guarantorReference && (
                            <div className="group mt-1">
                              <button
                                type="button"
                                onClick={() => setExpandedGuarantorId(
                                  expandedGuarantorId === loan._id ? null : loan._id
                                )}
                                aria-expanded={expandedGuarantorId === loan._id}
                                className="flex items-center gap-1 rounded text-[10px] font-semibold text-violet-600 hover:text-violet-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
                              >
                                <span className="rounded bg-violet-700 px-1 text-[9px] text-white">G</span>
                                {t('guarantorLabel')}
                              </button>
                              <div className={`hidden text-[10px] text-violet-600 group-hover:block group-focus-within:block ${
                                expandedGuarantorId === loan._id ? '!block' : ''
                              }`}>
                                <div className="font-semibold">{loan.guarantorReference.name}</div>
                                <div className="text-violet-500">+91 {loan.guarantorReference.mobile}</div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-4 align-top">
                      <div className="font-medium text-slate-700">{loan.vehicleNumber}</div>
                      <div className="text-xs text-slate-400">{loan.make} {loan.vehicleModel}</div>
                    </td>
                    <td className="p-4 align-top">
                      <div className="font-bold text-primary-600">₹ {loan.emiAmount?.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">{t('emi')}</span></div>
                      <div className="text-[10px] text-slate-500">₹ {loan.loanAmount?.toLocaleString()} {t('total')} • {loan.installments} {t('months')}</div>
                    </td>
                    <td className="p-4 relative align-top whitespace-nowrap" ref={activePickerId === loan._id ? dropdownRef : null}>
                      {
                        (()=>{
                          const style = STATUS_STYLES[loan.status] || STATUS_STYLES.active;
                          return canUpdateLoanStatus ? (
                            <button
                              onClick={() => {
                                if (loan.status !== 'reloan') {
                                  setActivePickerId(activePickerId === loan._id ? null : loan._id);
                                }
                              }}
                              disabled={changingStatus === loan._id || loan.status === 'reloan'}
                              className={`flex w-full min-w-[150px] max-w-[150px] items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-all shadow-sm
                                ${style.bg} ${style.text} ${style.border}
                                hover:shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed
                              `}
                              aria-haspopup="listbox"
                              aria-expanded={loan.status !== 'reloan' && activePickerId === loan._id}
                            >
                              <span className="inline-flex shrink-0">{style.icon}</span>
                              <span className="flex-1 text-center">{style.labelKey ? t(style.labelKey) : (loan.status || 'unknown')}</span>
                              <ChevronDownIcon size={14} strokeWidth={2.5} className={`ml-auto shrink-0 transition-transform duration-200 ${activePickerId === loan._id ? 'rotate-180' : ''}`} />
                            </button>
                          ) : (
                            <span className={`inline-flex max-w-[150px] items-center justify-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${style.bg} ${style.text} ${style.border}`}>
                              <span className="inline-flex shrink-0">{style.icon}</span>
                              <span>{style.labelKey ? t(style.labelKey) : (loan.status || 'unknown')}</span>
                            </span>
                          );
                        })()
                      }

                      {canUpdateLoanStatus && loan.status !== 'reloan' && activePickerId === loan._id && (
                        <div className="absolute top-12 left-4 z-[100] w-40 bg-white rounded-xl shadow-xl border border-slate-100 p-1 animate-in fade-in zoom-in-95 duration-150">
                          {STATUS_OPTIONS.map((s) => (
                            (() => {
                              const reloanBlocked = s === 'reloan' && loan.hasActiveReloan;
                              const blockMessage = t('activeReloanExists');
                              return (
                                <button
                                  key={s}
                                  disabled={reloanBlocked}
                                  title={reloanBlocked ? blockMessage : undefined}
                                  aria-disabled={reloanBlocked}
                                  onClick={() => {
                                    handleStatusChange(loan, s);
                                    setActivePickerId(null);
                                  }}
                                  className={`flex items-center gap-3 w-full px-3 py-2 text-[10px] font-bold uppercase tracking-widest rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40
                                    ${loan.status === s ? 'bg-slate-50 text-slate-900' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}
                                  `}
                                >
                                  <span className={`inline-flex shrink-0 ${STATUS_STYLES[s].text}`}>{STATUS_STYLES[s].icon}</span>
                                  {t(STATUS_STYLES[s].labelKey)}
                                </button>
                              );
                            })()
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="p-4 align-top whitespace-nowrap">
                      <div className="flex flex-nowrap items-center justify-center gap-2">
                        <Link
                          to={`/loans/${loan._id}/ledger`}
                          className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-all shadow-sm border border-emerald-100"
                          title="View Payment Ledger"
                        >
                          <TableIcon size={16} />
                        </Link>
                        {canEditLoans && <button
                          onClick={() => handleEdit(loan)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition-all"
                        >
                          <Edit2 size={16} />
                        </button>}
                        {canDeleteLoans && (
                          <button
                            onClick={() => handleDelete(loan)}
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
            {t('showing')} {(loans.length > 0 ? (page - 1) * pageSize + 1 : 0)}
            {' - '}
            {(loans.length > 0 ? (page - 1) * pageSize + loans.length : 0)}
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
              <label htmlFor="loan-page-size" className="font-medium text-slate-600">{t('loansPerPage')}</label>
              <select
                id="loan-page-size"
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

export default Loans;
