import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { format, addDays } from 'date-fns';
import { Calendar, Users, CheckCircle, AlertCircle, ChevronRight, Bed } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import WebChatWidget from '../components/WebChatWidget';
import { usePublicSettings } from '../hooks/useQueries';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

function StepIndicator({ current }) {
  const { t } = useLanguage();
  const steps = [
    { n: 1, label: t('reservations.colDates') },
    { n: 2, label: t('reservations.colRoom') },
    { n: 3, label: t('booking.step3Title') },
  ];
  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {steps.map((s, i) => (
        <div key={s.n} className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
            current > s.n ? 'bg-emerald-500 text-white' : current === s.n ? 'bg-primary-600 text-white' : 'bg-surface-200 dark:bg-surface-700 text-surface-500 dark:text-surface-400'
          }`}>
            {current > s.n ? <CheckCircle className="w-4 h-4" /> : s.n}
          </div>
          <span className={`text-sm font-medium hidden sm:block ${current === s.n ? 'text-surface-900 dark:text-surface-100' : 'text-surface-400'}`}>{s.label}</span>
          {i < steps.length - 1 && <ChevronRight className="w-4 h-4 text-surface-300 dark:text-surface-600" />}
        </div>
      ))}
    </div>
  );
}

export default function BookingPage() {
  const { t, dateLocale, intlLocale } = useLanguage();
  const [searchParams] = useSearchParams();
  const { data: publicSettings } = usePublicSettings();
  const propertyName = publicSettings?.property_name || 'Kambelleh';
  const currency = publicSettings?.currency || 'COP';
  const typeLabels = { PRIVATE: t('rooms.privateType'), SHARED: t('rooms.sharedType'), DORM: t('rooms.dormType') };
  useEffect(() => { document.title = `${t('booking.pageTitle')} — ${propertyName}`; }, [t, propertyName]);
  const [step, setStep] = useState(1);
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || format(new Date(), 'yyyy-MM-dd'));
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || format(addDays(new Date(), 1), 'yyyy-MM-dd'));
  const [guests, setGuests] = useState(Number(searchParams.get('guests') || 1));
  const [rooms, setRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomsError, setRoomsError] = useState('');
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [guestForm, setGuestForm] = useState({ name: '', email: '', phone: '' });
  const [specialRequests, setSpecialRequests] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [success, setSuccess] = useState(false);
  const [createdReservation, setCreatedReservation] = useState(null);

  const nights = Math.ceil((new Date(checkOut) - new Date(checkIn)) / (1000 * 60 * 60 * 24));
  const totalPrice = selectedRoom ? Number(selectedRoom.pricePerNight) * nights : 0;

  const searchRooms = async () => {
    setLoadingRooms(true);
    setRoomsError('');
    setRooms([]);
    try {
      const res = await fetch(`${API_URL}/public/rooms/availability?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || t('booking.searchError'));
      }
      const data = await res.json();
      setRooms(data.rooms || []);
      if (data.rooms?.length === 0) setRoomsError(t('booking.noRoomsDates'));
    } catch (e) {
      setRoomsError(e.message);
    } finally {
      setLoadingRooms(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (new Date(checkOut) <= new Date(checkIn)) {
      setRoomsError(t('booking.searchError'));
      return;
    }
    searchRooms();
    setStep(2);
  };

  useEffect(() => {
    if (searchParams.get('checkIn') && searchParams.get('checkOut')) {
      searchRooms();
      setStep(2);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await fetch(`${API_URL}/public/reservations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkIn,
          checkOut,
          adults: guests,
          children: 0,
          roomId: selectedRoom.id,
          guest: guestForm,
          specialRequests: specialRequests || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || t('booking.bookError'));
      }
      const data = await res.json();
      setCreatedReservation(data.reservation);
      setSuccess(true);
    } catch (e) {
      setSubmitError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Dark mode bg
  const bg = 'bg-[#f0fdf4] dark:bg-[#022c22] min-h-screen';

  if (success && createdReservation) {
    return (
      <div className={`${bg} flex items-center justify-center p-6`}>
        <div className="bg-white dark:bg-surface-800 rounded-2xl shadow-xl max-w-md w-full p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
          </div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100 mb-2">{t('booking.receivedTitle')}</h1>
          <p className="text-surface-600 dark:text-surface-400 mb-6">
            {t('booking.receivedDesc', { date: format(new Date(createdReservation.checkIn), "d 'de' MMMM yyyy", { locale: dateLocale }) })}
          </p>
          <div className="bg-surface-50 dark:bg-surface-900 rounded-xl p-4 text-left mb-6 border border-surface-200 dark:border-surface-700">
            <div className="flex items-center gap-2 mb-2">
              <Bed className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <span className="text-sm font-medium text-surface-700 dark:text-surface-300">{t('reservations.roomLabel')} {createdReservation.room?.number} — {createdReservation.room?.name}</span>
            </div>
            <div className="text-xs text-surface-500 dark:text-surface-400">
              {format(new Date(createdReservation.checkIn), 'dd MMM', { locale: dateLocale })} → {format(new Date(createdReservation.checkOut), 'dd MMM yyyy', { locale: dateLocale })} · {nights} {nights === 1 ? t('common.nights') : t('common.nightsPlural')}
            </div>
            <div className="text-sm font-bold text-surface-900 dark:text-surface-100 mt-2">
              {currency} ${Number(createdReservation.totalAmount).toLocaleString(intlLocale)}
            </div>
            {publicSettings?.check_in_time && (
              <div className="text-xs text-surface-500 dark:text-surface-400 mt-1">
                Check-in {publicSettings.check_in_time} · Check-out {publicSettings.check_out_time || '10:00'}
              </div>
            )}
          </div>
          <p className="text-xs text-surface-400 dark:text-surface-500">
            {t('booking.contactUs')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${bg} p-6 relative`}>
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link to="/" className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">
            ← {propertyName}
          </Link>
          <LanguageSwitcher />
        </div>
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="km-title mb-2">{t('booking.title')}</h1>
          <p className="km-subtitle">{t('booking.subtitle')}</p>
        </div>

        <StepIndicator current={step} />

        <div className="km-card p-6">

          {/* Step 1: Dates */}
          {step === 1 && (
            <form onSubmit={handleSearch} className="space-y-4">
              <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100 mb-4">{t('booking.step1Title')}</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="check-in" className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('booking.checkinLabel')}</label>
                  <input
                    id="check-in"
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    min={format(new Date(), 'yyyy-MM-dd')}
                    required
                    className="km-input"
                  />
                </div>
                <div>
                  <label htmlFor="check-out" className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('booking.checkoutLabel')}</label>
                  <input
                    id="check-out"
                    type="date"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    min={format(addDays(new Date(checkIn), 1), 'yyyy-MM-dd')}
                    required
                    className="km-input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="guests" className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('booking.guestsLabel')}</label>
                <select
                  id="guests"
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="km-input"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n} {n === 1 ? t('booking.adultSingular') : t('booking.adultPlural')}</option>)}
                </select>
              </div>

              <button
                type="submit"
                className="km-btn-primary w-full"
              >
                <Calendar className="w-4 h-4" /> {t('booking.searchAvailability')}
              </button>
            </form>
          )}

          {/* Step 2: Room selection */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100">{t('booking.step2Title')}</h2>
                <button onClick={() => setStep(1)} className="text-sm text-emerald-700 dark:text-emerald-300 font-medium hover:underline">
                  {t('common.back')}
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-surface-500 dark:text-surface-400 mb-2">
                <Calendar className="w-3.5 h-3.5" />
                {format(new Date(checkIn), "d MMM", { locale: dateLocale })} → {format(new Date(checkOut), "d MMM yyyy", { locale: dateLocale })} · {nights} {nights === 1 ? t('common.nights') : t('common.nightsPlural')} · {guests} {guests === 1 ? t('booking.adultSingular') : t('booking.adultPlural')}
              </div>

              {loadingRooms && (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="h-24 bg-surface-100 dark:bg-surface-700 rounded-xl animate-pulse" />
                  ))}
                </div>
              )}

              {roomsError && !loadingRooms && (
                <div className="flex items-center gap-2 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {roomsError}
                </div>
              )}

              {!loadingRooms && rooms.length > 0 && (
                <div className="space-y-3">
                  {rooms.map(room => (
                    <button
                      key={room.id}
                      onClick={() => { setSelectedRoom(room); setStep(3); }}
                      className="w-full text-left p-4 rounded-xl border-2 border-surface-200 dark:border-surface-700 hover:border-primary-500 dark:hover:border-primary-500 transition-colors bg-white dark:bg-surface-700"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-semibold text-surface-900 dark:text-surface-100">#{room.number}</span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-surface-100 dark:bg-surface-600 text-surface-600 dark:text-surface-400">{typeLabels[room.type]}</span>
                          </div>
                          <p className="text-sm text-surface-700 dark:text-surface-300 font-medium">{room.name}</p>
                          <div className="flex items-center gap-1 mt-1">
                            <Users className="w-3.5 h-3.5 text-surface-400" />
                            <span className="text-xs text-surface-500 dark:text-surface-400">{t('booking.upToGuests', { count: room.capacity })}</span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-lg font-bold text-primary-600 dark:text-primary-400">
                            ${Number(room.pricePerNight).toLocaleString(intlLocale)}
                          </p>
                          <p className="text-xs text-surface-400">{t('booking.perNight')}</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 3: Guest info */}
          {step === 3 && selectedRoom && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100">{t('booking.step3Title')}</h2>
                <button type="button" onClick={() => setStep(2)} className="text-sm text-emerald-700 dark:text-emerald-300 font-medium hover:underline">
                  {t('common.back')}
                </button>
              </div>

              {/* Room summary */}
              <div className="bg-emerald-50/60 dark:bg-emerald-950/60 rounded-2xl p-4 border border-emerald-900/10 dark:border-emerald-500/20 mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-surface-900 dark:text-surface-100">#{selectedRoom.number} — {selectedRoom.name}</p>
                    <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5">
                      {format(new Date(checkIn), 'dd MMM', { locale: dateLocale })} → {format(new Date(checkOut), 'dd MMM yyyy', { locale: dateLocale })} · {nights} {nights === 1 ? t('common.nights') : t('common.nightsPlural')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300">${totalPrice.toLocaleString(intlLocale)}</p>
                    <p className="text-xs text-surface-400">total</p>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="name" className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('newReservation.guestName')}</label>
                <input
                  id="name"
                  type="text"
                  value={guestForm.name}
                  onChange={e => setGuestForm(f => ({ ...f, name: e.target.value }))}
                  required
                  minLength={2}
                  placeholder="Juan Pérez"
                  className="km-input"
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('newReservation.guestEmail')}</label>
                <input
                  id="email"
                  type="email"
                  value={guestForm.email}
                  onChange={e => setGuestForm(f => ({ ...f, email: e.target.value }))}
                  required
                  placeholder={t('login.emailPlaceholder')}
                  className="km-input"
                />
              </div>

              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('newReservation.guestPhone')}</label>
                <input
                  id="phone"
                  type="tel"
                  value={guestForm.phone}
                  onChange={e => setGuestForm(f => ({ ...f, phone: e.target.value }))}
                  placeholder="+57 300 000 0000"
                  className="km-input"
                />
              </div>

              <div>
                <label htmlFor="requests" className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('newReservation.notesLabel')}</label>
                <textarea
                  id="requests"
                  value={specialRequests}
                  onChange={e => setSpecialRequests(e.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder={t('newReservation.notesPlaceholder')}
                  className="km-input resize-none"
                />
              </div>

              {submitError && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="km-btn-primary w-full"
              >
                {submitting ? t('common.processing') : t('booking.confirmBooking')}
              </button>

              <p className="text-xs text-center text-surface-400 dark:text-surface-500">
                {t('booking.payAtCheckinNote')}
              </p>
            </form>
          )}
        </div>
      </div>
      <WebChatWidget propertyName={propertyName} />
    </div>
  );
}