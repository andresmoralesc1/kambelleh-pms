import { useState, useEffect, useCallback } from 'react';
import {
  Settings as SettingsIcon, Save, Loader2, Building2, Clock, Coins,
  Bell, MessageSquare, CreditCard, Link2, ChevronDown, ChevronUp,
  AlertCircle, CheckCircle2
} from 'lucide-react';
import { useSettings, useUpdateSettings } from '../hooks/useQueries';
import { toast } from '../components/ToastProvider';
import { useLanguage } from '../context/LanguageContext';

function Toggle({ id, checked, onChange, label, description }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex-1">
        <label htmlFor={id} className="text-sm font-medium text-surface-700 dark:text-surface-300">{label}</label>
        {description && <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        onClick={() => onChange({ target: { name: id, type: 'checkbox', checked: !checked } })}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${checked ? 'bg-primary-600' : 'bg-surface-300 dark:bg-surface-600'}`}
      >
        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
    </div>
  );
}

function SectionHeader({ icon: Icon, title, isOpen, onToggle, isDirty, unsavedLabel }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center gap-3 text-left"
    >
      <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/40 flex items-center justify-center">
        <Icon className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
      </div>
      <div className="flex-1">
        <h2 className="font-semibold text-surface-900 dark:text-surface-100">{title}</h2>
      </div>
      {isDirty && (
        <span className="px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">{unsavedLabel}</span>
      )}
      {isOpen ? <ChevronUp className="w-4 h-4 text-surface-400" /> : <ChevronDown className="w-4 h-4 text-surface-400" />}
    </button>
  );
}

function CollapsibleSection({ icon: Icon, title, children, isOpen, onToggle, isDirty, unsavedLabel }) {
  return (
    <section className="km-card overflow-hidden">
      <div className="p-5">
        <SectionHeader icon={Icon} title={title} isOpen={isOpen} onToggle={onToggle} isDirty={isDirty} unsavedLabel={unsavedLabel} />
      </div>
      {isOpen && (
        <div className="px-5 pb-5 border-t border-emerald-900/10 dark:border-emerald-500/15 pt-4">
          {children}
        </div>
      )}
    </section>
  );
}

function InputField({ id, label, type = 'text', description, error, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{label}</label>
      {description && <p className="text-xs text-surface-500 dark:text-surface-400 mb-1">{description}</p>}
      <input
        id={id}
        type={type}
        className={`km-input ${error ? 'border-red-500' : ''}`}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{error}</p>}
    </div>
  );
}

function SelectField({ id, label, children, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{label}</label>
      <select
        id={id}
        className="km-input"
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

function NumberField({ id, label, min, max, error, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{label}</label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        className="km-input"
        {...props}
      />
      {error && <p className="mt-1 text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{error}</p>}
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className="km-page space-y-4">
      <div className="h-8 w-48 bg-emerald-100/70 dark:bg-emerald-950/50 rounded-lg animate-pulse" />
      <div className="space-y-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="km-card p-5">
            <div className="h-5 w-32 bg-emerald-100/60 dark:bg-emerald-950/40 rounded animate-pulse mb-4" />
            <div className="space-y-3">
              {[...Array(2)].map((_, j) => (
                <div key={j} className="h-10 bg-emerald-100/60 dark:bg-emerald-950/40 rounded-xl animate-pulse" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const INITIAL_SECTIONS = {
  property: true,
  schedules: false,
  currency: false,
  cancellation: false,
  services: false,
  notifications: false,
  channels: false,
  payments: false,
};

export default function Settings() {
  const { t } = useLanguage();
  useEffect(() => { document.title = t('settings.pageTitle'); }, [t]);

  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();

  const [form, setForm] = useState({
    property_name: '', property_address: '', property_phone: '', property_email: '',
    check_in_time: '14:00', check_out_time: '10:00',
    currency: 'ARS', cancellation_policy: '', services_included: '',
    notifications_email_confirmation: false, notifications_whatsapp_confirmation: false,
    notifications_reminder_checkin: false, notifications_reminder_checkout: false,
    channel_airbnb_enabled: false, channel_airbnb_listing_id: '',
    channel_google_enabled: false, channel_booking_enabled: false,
    payment_stripe_public_key: '', payment_default_method: 'card',
    payment_require_advance: false, payment_advance_percentage: 30,
  });

  const [openSections, setOpenSections] = useState(INITIAL_SECTIONS);
  const [dirtySections, setDirtySections] = useState({});
  const [errors, setErrors] = useState({});
  const [saveStatus, setSaveStatus] = useState(null);

  useEffect(() => {
    if (settings) setForm(prev => ({ ...prev, ...settings }));
  }, [settings]);

  const toggleSection = useCallback((key) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let finalValue = value;
    if (type === 'checkbox') finalValue = checked;
    else if (type === 'number') finalValue = value === '' ? 0 : Number(value);
    setForm(prev => ({ ...prev, [name]: finalValue }));
    setDirtySections(prev => ({ ...prev, [name]: true }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: null }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (form.property_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.property_email)) {
      newErrors.property_email = t('settings.invalidEmail');
    }
    if (form.property_phone && !/^[+]?[\d\s\-()]{7,}$/.test(form.property_phone)) {
      newErrors.property_phone = t('settings.invalidPhone');
    }
    if (form.payment_advance_percentage < 0 || form.payment_advance_percentage > 100) {
      newErrors.payment_advance_percentage = t('settings.invalidRange');
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error(t('settings.fixErrors'));
      return;
    }
    try {
      await updateSettings.mutateAsync(form);
      setDirtySections({});
      setSaveStatus('success');
      setTimeout(() => setSaveStatus(null), 3000);
      toast.success(t('settings.savedSuccess'));
    } catch (err) {
      setSaveStatus('error');
      setTimeout(() => setSaveStatus(null), 3000);
      toast.error(t('settings.saveError'));
    }
  };

  const isDirty = (section) => {
    if (section === 'property') return dirtySections.property_name || dirtySections.property_address || dirtySections.property_phone || dirtySections.property_email;
    if (section === 'schedules') return dirtySections.check_in_time || dirtySections.check_out_time;
    if (section === 'currency') return dirtySections.currency;
    if (section === 'cancellation') return dirtySections.cancellation_policy;
    if (section === 'services') return dirtySections.services_included;
    if (section === 'notifications') return dirtySections.notifications_email_confirmation || dirtySections.notifications_whatsapp_confirmation || dirtySections.notifications_reminder_checkin || dirtySections.notifications_reminder_checkout;
    if (section === 'channels') return dirtySections.channel_airbnb_enabled || dirtySections.channel_airbnb_listing_id || dirtySections.channel_google_enabled || dirtySections.channel_booking_enabled;
    if (section === 'payments') return dirtySections.payment_stripe_public_key || dirtySections.payment_default_method || dirtySections.payment_require_advance || dirtySections.payment_advance_percentage;
    return false;
  };

  if (isLoading) return <SettingsSkeleton />;

  const unsavedLabel = t('settings.unsaved');

  return (
    <div className="km-page space-y-4" role="main">
      <header className="flex items-center gap-3 mb-6">
        <div className="w-11 h-11 rounded-2xl bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center">
          <SettingsIcon className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
        </div>
        <div>
          <h1 className="km-title">{t('settings.title')}</h1>
          <p className="km-subtitle">{t('settings.subtitle')}</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4 max-w-2xl">
        {/* Property Info */}
        <CollapsibleSection icon={Building2} title={t('settings.propertySection')} isOpen={openSections.property} onToggle={() => toggleSection('property')} isDirty={isDirty('property')} unsavedLabel={unsavedLabel}>
          <div className="space-y-3">
            <InputField id="property_name" name="property_name" label={t('settings.propertyName')} value={form.property_name} onChange={handleChange} placeholder="Kambelleh" />
            <InputField id="property_address" name="property_address" label={t('settings.propertyAddress')} value={form.property_address} onChange={handleChange} placeholder="San Rafael & Guatapé, Antioquia" />
            <div className="grid grid-cols-2 gap-3">
              <InputField id="property_phone" name="property_phone" label={t('settings.propertyPhone')} value={form.property_phone} onChange={handleChange} placeholder="+57 300 000 0000" error={errors.property_phone} />
              <InputField id="property_email" name="property_email" label={t('settings.propertyEmail')} type="email" value={form.property_email} onChange={handleChange} placeholder="info@kambelleh.com" error={errors.property_email} />
            </div>
          </div>
        </CollapsibleSection>

        {/* Schedules */}
        <CollapsibleSection icon={Clock} title={t('settings.schedulesSection')} isOpen={openSections.schedules} onToggle={() => toggleSection('schedules')} isDirty={isDirty('schedules')} unsavedLabel={unsavedLabel}>
          <div className="grid grid-cols-2 gap-4">
            <InputField id="check_in_time" name="check_in_time" label={t('settings.checkinTime')} type="time" value={form.check_in_time} onChange={handleChange} />
            <InputField id="check_out_time" name="check_out_time" label={t('settings.checkoutTime')} type="time" value={form.check_out_time} onChange={handleChange} />
          </div>
        </CollapsibleSection>

        {/* Currency */}
        <CollapsibleSection icon={Coins} title={t('settings.currencySection')} isOpen={openSections.currency} onToggle={() => toggleSection('currency')} isDirty={isDirty('currency')} unsavedLabel={unsavedLabel}>
          <SelectField id="currency" name="currency" label={t('settings.defaultCurrency')} value={form.currency} onChange={handleChange}>
            <option value="ARS">ARS</option>
            <option value="COP">COP</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </SelectField>
        </CollapsibleSection>

        {/* Cancellation */}
        <CollapsibleSection icon={AlertCircle} title={t('settings.cancellationSection')} isOpen={openSections.cancellation} onToggle={() => toggleSection('cancellation')} isDirty={isDirty('cancellation')} unsavedLabel={unsavedLabel}>
          <textarea
            id="cancellation_policy"
            name="cancellation_policy"
            value={form.cancellation_policy}
            onChange={handleChange}
            rows={3}
            className="km-input resize-none"
            placeholder={t('settings.cancellationPlaceholder')}
          />
        </CollapsibleSection>

        {/* Services */}
        <CollapsibleSection icon={CheckCircle2} title={t('settings.servicesSection')} isOpen={openSections.services} onToggle={() => toggleSection('services')} isDirty={isDirty('services')} unsavedLabel={unsavedLabel}>
          <textarea
            id="services_included"
            name="services_included"
            value={form.services_included}
            onChange={handleChange}
            rows={4}
            className="km-input resize-none"
            placeholder="WiFi&#10;Desayuno&#10;Aire acondicionado"
          />
        </CollapsibleSection>

        {/* Notifications */}
        <CollapsibleSection icon={Bell} title={t('settings.notificationsSection')} isOpen={openSections.notifications} onToggle={() => toggleSection('notifications')} isDirty={isDirty('notifications')} unsavedLabel={unsavedLabel}>
          <div className="space-y-4">
            <Toggle id="notifications_email_confirmation" checked={form.notifications_email_confirmation} onChange={handleChange} label={t('settings.emailConf')} description={t('settings.emailConfDesc')} />
            <Toggle id="notifications_whatsapp_confirmation" checked={form.notifications_whatsapp_confirmation} onChange={handleChange} label={t('settings.waConf')} description={t('settings.waConfDesc')} />
            <Toggle id="notifications_reminder_checkin" checked={form.notifications_reminder_checkin} onChange={handleChange} label={t('settings.checkinReminder')} description={t('settings.checkinReminderDesc')} />
            <Toggle id="notifications_reminder_checkout" checked={form.notifications_reminder_checkout} onChange={handleChange} label={t('settings.checkoutReminder')} description={t('settings.checkoutReminderDesc')} />
          </div>
        </CollapsibleSection>

        {/* Channels */}
        <CollapsibleSection icon={Link2} title={t('settings.channelsSection')} isOpen={openSections.channels} onToggle={() => toggleSection('channels')} isDirty={isDirty('channels')} unsavedLabel={unsavedLabel}>
          <div className="space-y-4">
            <Toggle id="channel_airbnb_enabled" checked={form.channel_airbnb_enabled} onChange={handleChange} label="Airbnb" />
            {form.channel_airbnb_enabled && (
              <InputField id="channel_airbnb_listing_id" name="channel_airbnb_listing_id" label="Airbnb Listing ID" value={form.channel_airbnb_listing_id} onChange={handleChange} placeholder="ABC123XYZ" />
            )}
            <Toggle id="channel_google_enabled" checked={form.channel_google_enabled} onChange={handleChange} label="Google" />
            <Toggle id="channel_booking_enabled" checked={form.channel_booking_enabled} onChange={handleChange} label="Booking.com" />
          </div>
        </CollapsibleSection>

        {/* Payments */}
        <CollapsibleSection icon={CreditCard} title={t('settings.paymentsSection')} isOpen={openSections.payments} onToggle={() => toggleSection('payments')} isDirty={isDirty('payments')} unsavedLabel={unsavedLabel}>
          <div className="space-y-4">
            <InputField id="payment_stripe_public_key" name="payment_stripe_public_key" label="Stripe Public Key" value={form.payment_stripe_public_key} onChange={handleChange} placeholder="pk_test_..." />
            <SelectField id="payment_default_method" name="payment_default_method" label={t('settings.defaultPayMethod')} value={form.payment_default_method} onChange={handleChange}>
              <option value="card">{t('settings.card')}</option>
              <option value="cash">{t('settings.cash')}</option>
              <option value="transfer">{t('settings.transfer')}</option>
            </SelectField>
            <div className="space-y-3">
              <Toggle id="payment_require_advance" checked={form.payment_require_advance} onChange={handleChange} label={t('settings.requireAdvance')} description={t('settings.requireAdvanceDesc')} />
              {form.payment_require_advance && (
                <NumberField id="payment_advance_percentage" name="payment_advance_percentage" label={t('settings.advancePct')} min={0} max={100} value={form.payment_advance_percentage} onChange={handleChange} error={errors.payment_advance_percentage} />
              )}
            </div>
          </div>
        </CollapsibleSection>

        {/* Save Button */}
        <div className="flex items-center justify-between pt-4">
          <div className="flex items-center gap-2 text-sm">
            {saveStatus === 'success' && (
              <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
                <CheckCircle2 className="w-4 h-4" /> {t('common.saved')}
              </span>
            )}
            {saveStatus === 'error' && (
              <span className="flex items-center gap-1 text-red-600 dark:text-red-400">
                <AlertCircle className="w-4 h-4" /> Error
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={updateSettings.isPending}
            className="km-btn-primary"
          >
            {updateSettings.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {updateSettings.isPending ? t('common.saving') : t('common.saveChanges')}
          </button>
        </div>
      </form>
    </div>
  );
}
