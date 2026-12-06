import { useState, useEffect } from 'react';
import { Plus, Search, Pencil, X, Users, Trash2, Mail, Shield, Calendar } from 'lucide-react';
import { useUsers, useCreateUser, useUpdateUser, useDeleteUser, useChangePassword } from '../hooks/useQueries';
import { useToast } from '../components/ToastProvider';
import { useLanguage } from '../context/LanguageContext';
import { format } from 'date-fns';

const roleConfig = {
  ADMIN: { labelKey: 'staff.roleAdmin', bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-300' },
  MANAGER: { labelKey: 'staff.roleManager', bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-300' },
  RECEPCIONIST: { labelKey: 'staff.roleReceptionist', bg: 'bg-emerald-100 dark:bg-emerald-900/30', text: 'text-emerald-700 dark:text-emerald-300' },
};

function RoleBadge({ role }) {
  const { t } = useLanguage();
  const cfg = roleConfig[role] || roleConfig.RECEPCIONIST;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
      {t(cfg.labelKey)}
    </span>
  );
}

function UserModal({ user, onClose }) {
  const { t } = useLanguage();
  const [form, setForm] = useState(user || {
    name: '', email: '', role: 'RECEPCIONIST', password: '',
  });
  const [error, setError] = useState('');
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const toast = useToast();
  const isEditing = !!user;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email)) {
      setError(t('settings.invalidEmail'));
      return;
    }

    if (!isEditing && !form.password) {
      setError(t('staff.minPassword'));
      return;
    }

    if (!isEditing && form.password && form.password.length < 6) {
      setError(t('staff.minPassword'));
      return;
    }

    try {
      if (isEditing) {
        const updateData = { name: form.name, email: form.email, role: form.role };
        await updateUser.mutateAsync({ id: user.id, data: updateData });
        toast.success(t('staff.updatedToast'));
      } else {
        await createUser.mutateAsync(form);
        toast.success(t('staff.createdToast'));
      }
      onClose();
    } catch (err) {
      const msg = err.response?.data?.error || t('common.errorGeneric');
      setError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="user-modal-title">
      <div className="km-modal w-full max-w-md p-6 max-h-[90vh] overflow-y-auto modal-enter">
        <div className="flex items-center justify-between mb-4">
          <h2 id="user-modal-title" className="text-lg font-bold text-surface-900 dark:text-surface-100">
            {isEditing ? t('staff.editUser') : t('staff.newUserTitle')}
          </h2>
          <button onClick={onClose} aria-label={t('common.close')} className="p-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/40 text-surface-500 dark:text-surface-400"><X className="w-5 h-5" /></button>
        </div>

        {error && (
          <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">{t('staff.fullNameLabel')}</label>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
              className="km-input"
              required placeholder="María García López" />
          </div>
          <div>
            <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">{t('staff.emailLabel')}</label>
            <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
              className="km-input"
              required placeholder="maria@kambelleh.com" />
          </div>
          <div>
            <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">{t('staff.roleLabel')}</label>
            <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}
              className="km-input">
              <option value="ADMIN">{t('staff.roleAdmin')}</option>
              <option value="MANAGER">{t('staff.roleManager')}</option>
              <option value="RECEPCIONIST">{t('staff.roleReceptionist')}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">
              {t('staff.passwordLabel')} {isEditing && <span className="text-surface-400 dark:text-surface-500">{t('staff.passwordEditHint')}</span>}
            </label>
            <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
              className="km-input"
              placeholder={isEditing ? '••••••••' : t('staff.minPasswordPlaceholder')} />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="km-btn-ghost flex-1">
              {t('common.cancel')}
            </button>
            <button type="submit" disabled={createUser.isPending || updateUser.isPending} className="km-btn-primary flex-1 disabled:opacity-50">
              {(createUser.isPending || updateUser.isPending) ? t('common.saving') : isEditing ? t('common.save') : t('common.create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PasswordModal({ user, onClose }) {
  const { t } = useLanguage();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const changePassword = useChangePassword();
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!password || password.length < 6) {
      setError(t('staff.minPassword'));
      return;
    }

    if (password !== confirmPassword) {
      setError(t('staff.passwordMismatch'));
      return;
    }

    try {
      await changePassword.mutateAsync({ id: user.id, data: { password } });
      toast.success(t('staff.passwordUpdated'));
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || t('staff.passwordError'));
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="password-modal-title">
      <div className="km-modal w-full max-w-md p-6 modal-enter">
        <div className="flex items-center justify-between mb-4">
          <h2 id="password-modal-title" className="text-lg font-bold text-surface-900 dark:text-surface-100">{t('staff.changePassword')}</h2>
          <button onClick={onClose} aria-label={t('common.close')} className="p-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/40 text-surface-500 dark:text-surface-400"><X className="w-5 h-5" /></button>
        </div>

        {error && (
          <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-surface-600 dark:text-surface-400">
            {t('staff.userLabel')} <span className="font-medium text-surface-900 dark:text-surface-100">{user.name}</span>
          </p>
          <div>
            <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">{t('staff.newPassword')} *</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)}
              className="km-input"
              required placeholder={t('staff.minPasswordPlaceholder')} />
          </div>
          <div>
            <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">{t('staff.confirmPassword')} *</label>
            <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
              className="km-input"
              required placeholder={t('staff.repeatPasswordPlaceholder')} />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="km-btn-ghost flex-1">
              {t('common.cancel')}
            </button>
            <button type="submit" disabled={changePassword.isPending} className="km-btn-primary flex-1 disabled:opacity-50">
              {changePassword.isPending ? t('common.saving') : t('staff.changePassword')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function UserCard({ user, onEdit, onDelete, onChangePassword }) {
  const { t, dateLocale } = useLanguage();
  const totalReservations = user._count?.reservations || 0;

  return (
    <div className="km-card p-5 hover:-translate-y-0.5 transition-all duration-200">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-sm font-bold">
            {user.name.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-surface-900 dark:text-surface-100">{user.name}</p>
            <p className="text-xs text-surface-500 dark:text-surface-400">
              {t(totalReservations === 1 ? 'staff.reservationsCreated' : 'staff.reservationsCreatedPlural', { count: totalReservations })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => onChangePassword(user)}
            aria-label={`${t('staff.changePassword')} — ${user.name}`}
            className="p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/30 text-surface-500 dark:text-surface-400 hover:text-blue-600 dark:hover:text-blue-300 transition-colors"
            title={t('staff.changePassword')}>
            <Shield className="w-4 h-4" />
          </button>
          <button onClick={() => onEdit(user)}
            aria-label={`${t('common.edit')} ${user.name}`}
            className="p-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/30 text-surface-500 dark:text-surface-400 hover:text-emerald-700 dark:hover:text-emerald-200 transition-colors">
            <Pencil className="w-4 h-4" />
          </button>
          <button onClick={() => onDelete(user)}
            aria-label={`${t('common.delete')} ${user.name}`}
            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 text-surface-500 dark:text-surface-400 hover:text-red-600 dark:hover:text-red-400 transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-1.5 text-sm text-surface-600 dark:text-surface-400">
        <div className="flex items-center gap-2">
          <Mail className="w-3.5 h-3.5 text-surface-500 dark:text-surface-400 flex-shrink-0" />
          <span className="truncate">{user.email}</span>
        </div>
        <div className="flex items-center gap-2">
          <RoleBadge role={user.role} />
        </div>
        {user.createdAt && (
          <div className="flex items-center gap-2 text-xs text-surface-400 dark:text-surface-500">
            <Calendar className="w-3.5 h-3.5" />
            <span>{t('staff.createdAt', { date: format(new Date(user.createdAt), 'dd MMM yyyy', { locale: dateLocale }) })}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Staff() {
  const { t } = useLanguage();
  useEffect(() => { document.title = t('staff.pageTitle'); }, [t]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [passwordUser, setPasswordUser] = useState(null);
  const { data, isLoading } = useUsers();
  const deleteUser = useDeleteUser();
  const toast = useToast();

  const users = data?.users || [];

  const filtered = users.filter(u => {
    if (!search) return true;
    const s = search.toLowerCase();
    return u.name?.toLowerCase().includes(s) || u.email?.toLowerCase().includes(s);
  });

  const handleDelete = (user) => {
    setConfirmState({
      title: t('staff.deleteTitle'),
      message: t('staff.deleteMessage', { name: user.name }),
      confirmLabel: t('common.delete'),
      confirmVariant: 'danger',
      resolve: async (ok) => {
        if (!ok) return;
        try {
          await deleteUser.mutateAsync(user.id);
          toast.success(t('staff.deletedToast', { name: user.name }));
        } catch (err) {
          toast.error(err.response?.data?.error || t('common.errorGeneric'));
        }
      },
    });
  };

  const handleConfirm = () => { confirmState?.resolve?.(true); setConfirmState(null); };
  const handleCancel = () => { confirmState?.resolve?.(false); setConfirmState(null); };

  return (
    <div className="km-page space-y-5" role="main">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="km-title">{t('staff.title')}</h1>
          <p className="km-subtitle">{t('staff.registeredCount', { count: users.length })}</p>
        </div>
        <button onClick={() => setShowModal(true)}
          className="km-btn-primary"
          aria-label={t('staff.newUser')}>
          <Plus className="w-4 h-4" aria-hidden="true" /> {t('staff.newUser')}
        </button>
      </header>

      {/* Search */}
      <div className="relative max-w-md">
        <label htmlFor="user-search" className="sr-only">{t('common.search')}</label>
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-700/60 dark:text-emerald-300/60" aria-hidden="true" />
        <input id="user-search" value={search} onChange={e => setSearch(e.target.value)}
          placeholder={t('staff.searchPlaceholder')}
          className="km-input pl-10 rounded-full" />
      </div>

      {/* Loading skeleton */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => <div key={i} className="h-36 km-card animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="km-card flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-900/50 flex items-center justify-center mb-4">
            <Users className="w-7 h-7 text-emerald-600 dark:text-emerald-300" />
          </div>
          <h3 className="font-semibold text-emerald-950 dark:text-emerald-100 mb-1">{t('staff.emptyTitle')}</h3>
          <p className="text-sm text-emerald-800/70 dark:text-emerald-200/70 mb-4 max-w-xs">
            {search ? t('staff.emptySearch', { search }) : t('staff.emptyDesc')}
          </p>
          <button onClick={() => setShowModal(true)}
            className="km-btn-primary"
            aria-label={t('staff.registerUser')}>
            <Plus className="w-4 h-4" aria-hidden="true" /> {t('staff.registerUser')}
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(user => (
            <UserCard key={user.id} user={user}
              onEdit={(u) => { setEditingUser(u); setShowModal(true); }}
              onDelete={handleDelete}
              onChangePassword={(u) => setPasswordUser(u)} />
          ))}
        </div>
      )}

      {showModal && <UserModal user={editingUser} onClose={() => { setShowModal(false); setEditingUser(null); }} />}
      {passwordUser && <PasswordModal user={passwordUser} onClose={() => setPasswordUser(null)} />}
      {confirmState && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-[90] p-4" role="dialog" aria-modal="true">
          <div className="km-modal w-full max-w-sm p-6 modal-enter">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <svg className="w-5 h-5 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
              </div>
              <div>
                <h2 className="text-lg font-bold text-surface-900 dark:text-surface-100">{confirmState.title}</h2>
              </div>
            </div>
            <p className="text-sm text-surface-600 dark:text-surface-400 mb-6">{confirmState.message}</p>
            <div className="flex gap-3 justify-end">
              <button onClick={handleCancel} className="km-btn-ghost">{t('common.cancel')}</button>
              <button onClick={handleConfirm} className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-medium active:scale-[0.97] transition-all duration-150">{confirmState.confirmLabel}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
