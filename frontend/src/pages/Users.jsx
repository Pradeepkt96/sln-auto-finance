import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, ArrowUpDown, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import sln from '../slnApiClient';
import PasswordStrength from '../components/PasswordStrength';
import { getPasswordStrength } from '../utils/passwordStrength';
import { toast } from '../utils/toast';

const ROLES = ['admin', 'staff', 'viewer', 'customer'];

const Users = () => {
  const { t, i18n } = useTranslation();
  const role = localStorage.getItem('role');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showForm, setShowForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [username, setUsername] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [newRole, setNewRole] = useState('viewer');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await sln.get('/auth/users');
      setUsers(data);
    } catch (fetchError) {
      console.error('Failed to fetch users:', fetchError);
      setLoadError(fetchError.response?.data?.message || t('usersLoadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter((user) => (
      [user.username, user.mobile, user.role].some((value) => value?.toLowerCase().includes(term))
    ));
  }, [users, search]);

  const sortedUsers = useMemo(() => [...filteredUsers].sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'createdAt') {
      comparison = (new Date(a.createdAt || 0)).getTime() - (new Date(b.createdAt || 0)).getTime();
    } else {
      const getValue = (user) => sortBy === 'role'
        ? t(`role${(user.role || 'viewer').charAt(0).toUpperCase()}${(user.role || 'viewer').slice(1)}`)
        : user.username || '';
      comparison = getValue(a).localeCompare(getValue(b), i18n.language, { sensitivity: 'base' });
    }
    return sortOrder === 'asc' ? comparison : -comparison;
  }), [filteredUsers, sortBy, sortOrder, t, i18n.language]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const renderSortIcon = (field) => {
    if (sortBy !== field) return <ArrowUpDown size={14} className="text-slate-400" aria-hidden="true" />;
    return sortOrder === 'asc'
      ? <ArrowUp size={14} className="text-primary-600" aria-hidden="true" />
      : <ArrowDown size={14} className="text-primary-600" aria-hidden="true" />;
  };

  const resetForm = () => {
    setEditingUserId(null);
    setUsername('');
    setMobile('');
    setPassword('');
    setNewRole('viewer');
    setError('');
    setShowForm(false);
  };

  const handleSaveUser = async (event) => {
    event.preventDefault();
    setError('');
    const isEditing = Boolean(editingUserId);

    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setError(t('validMobileRequired'));
      return;
    }
    if ((!editingUserId || password) && !getPasswordStrength(password, username).isValid) {
      setError(t('passwordRequirementsNotMet'));
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        username: username.trim(),
        mobile,
        ...(password ? { password } : {}),
      };
      if (!editingUserId) {
        payload.password = password;
        payload.role = role === 'admin' ? newRole : 'viewer';
        payload.language = i18n.language;
      } else if (role === 'admin') {
        payload.role = newRole;
      }

      if (editingUserId) {
        await sln.put(`/auth/users/${editingUserId}`, payload);
      } else {
        await sln.post('/auth/users', payload);
      }
      resetForm();
      toast.success(t(isEditing ? 'userUpdated' : 'userCreated'));
      await fetchUsers();
    } catch (createError) {
      setError(createError.response?.data?.message || t(isEditing ? 'userUpdateFailed' : 'userCreateFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditUser = (user) => {
    setEditingUserId(user._id);
    setUsername(user.username || '');
    setMobile(user.mobile || '');
    setPassword('');
    setNewRole(user.role || 'viewer');
    setError('');
    setShowForm(true);
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(t('deleteUserConfirmation'))) return;
    try {
      await sln.delete(`/auth/users/${user._id}`);
      toast.success(t('userDeleted'));
      await fetchUsers();
    } catch (deleteError) {
      toast.error(deleteError.response?.data?.message || t('userDeleteFailed'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <div className="relative w-full max-w-md flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="input-field py-2 pl-9 pr-9 text-sm"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('searchUsers')}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={t('clearSearch')}
              >
                <X size={14} />
              </button>
            )}
          </div>
          {!showForm && (
            <button
              type="button"
              onClick={() => { resetForm(); setShowForm(true); }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-primary-500 sm:ml-auto sm:w-auto"
            >
              <Plus size={18} />
              {t('createUser')}
            </button>
          )}
        </div>
      </div>

      {loadError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</div>}

      {showForm && (
        <form onSubmit={handleSaveUser} className="card space-y-4">
          <h3 className="text-lg font-semibold text-slate-800">{t(editingUserId ? 'editUser' : 'createUser')}</h3>
          {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm font-medium text-slate-700">
              {t('name')}
              <input className="input-field" value={username} onChange={(event) => setUsername(event.target.value)} required autoComplete="name" />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              {t('mobileNumber')}
              <input className="input-field" type="tel" inputMode="numeric" value={mobile} onChange={(event) => setMobile(event.target.value.replace(/\D/g, '').slice(0, 10))} required maxLength={10} autoComplete="tel" />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              {editingUserId ? t('newPasswordOptional') : t('password')}
              <input className="input-field" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required={!editingUserId} minLength={8} autoComplete="new-password" />
            </label>
            {role === 'admin' && (
              <label className="space-y-1 text-sm font-medium text-slate-700">
                {t('role')}
                <select className="input-field" value={newRole} onChange={(event) => setNewRole(event.target.value)}>
                  {ROLES.map((userRole) => <option key={userRole} value={userRole}>{t(`role${userRole.charAt(0).toUpperCase()}${userRole.slice(1)}`)}</option>)}
                </select>
              </label>
            )}
          </div>
          {(!editingUserId || password) && <PasswordStrength password={password} username={username} />}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={resetForm} className="rounded-lg border border-slate-200 px-5 py-2.5 font-semibold text-slate-600 transition hover:bg-slate-50" disabled={submitting}>
              {t('cancel')}
            </button>
            <button type="submit" className="rounded-lg bg-primary-600 px-5 py-2.5 font-semibold text-white transition hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-60" disabled={submitting}>
              {submitting ? t(editingUserId ? 'updatingUser' : 'creatingUser') : t(editingUserId ? 'updateUser' : 'createUser')}
            </button>
          </div>
        </form>
      )}

      <div className="card p-0 overflow-hidden shadow-sm border-slate-100">
        {loading ? (
          <p className="py-8 text-center text-slate-500">{t('loadingUsers')}</p>
        ) : filteredUsers.length === 0 ? (
          <p className="py-8 text-center text-slate-500">{t('noUsersFound')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="w-16 p-4 text-center">{t('serialNumber')}</th>
                  <th className="p-4" aria-sort={sortBy === 'username' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" onClick={() => handleSort('username')} className="inline-flex items-center gap-2 text-xs font-bold uppercase transition-colors hover:text-primary-600">
                      {t('name')}{renderSortIcon('username')}
                    </button>
                  </th>
                  <th className="p-4">{t('mobileNumber')}</th>
                  <th className="p-4" aria-sort={sortBy === 'role' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" onClick={() => handleSort('role')} className="inline-flex items-center gap-2 text-xs font-bold uppercase transition-colors hover:text-primary-600">
                      {t('role')}{renderSortIcon('role')}
                    </button>
                  </th>
                  <th className="p-4" aria-sort={sortBy === 'createdAt' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" onClick={() => handleSort('createdAt')} className="inline-flex items-center gap-2 text-xs font-bold uppercase transition-colors hover:text-primary-600">
                      {t('createdAt')}{renderSortIcon('createdAt')}
                    </button>
                  </th>
                  <th className="p-4">{t('userActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {sortedUsers.map((user, index) => (
                  <tr key={user._id} className="text-sm text-slate-700 transition-colors hover:bg-primary-50/40">
                    <td className="px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-slate-400">{index + 1}</td>
                    <td className="px-4 py-3.5 font-semibold text-slate-800">{user.username || '—'}</td>
                    <td className="px-4 py-3.5 font-mono text-slate-600">{user.mobile}</td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        user.role === 'admin' ? 'bg-rose-100 text-rose-700'
                          : user.role === 'staff' ? 'bg-teal-100 text-teal-700'
                            : user.role === 'customer' ? 'bg-amber-100 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                      }`}>
                        {t(`role${(user.role || 'viewer').charAt(0).toUpperCase()}${(user.role || 'viewer').slice(1)}`)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">{user.createdAt ? new Date(user.createdAt).toLocaleDateString(i18n.language) : '—'}</td>
                    <td className="px-4 py-3.5">
                      {(role === 'admin' || user.role !== 'admin') && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditUser(user)}
                            className="rounded-md p-1.5 text-slate-500 transition hover:bg-primary-50 hover:text-primary-600"
                            aria-label={`${t('editUser')}: ${user.username || user.mobile}`}
                            title={t('editUser')}
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(user)}
                            className="rounded-md p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                            aria-label={`${t('deleteUser')}: ${user.username || user.mobile}`}
                            title={t('deleteUser')}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Users;
