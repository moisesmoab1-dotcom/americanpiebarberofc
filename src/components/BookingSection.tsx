import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Copy,
  Flame,
  Lock,
  MessageCircle,
  Sparkles,
  User,
} from 'lucide-react';
import { DEFAULT_SERVICES, VALIDATION_LIMITS } from '../constants';
import {
  checkPhonePromoEligibility,
  createBookingTransaction,
  subscribeToDayAvailability,
} from '../services/bookingService';
import type {
  AppointmentRecord,
  BarbershopSettings,
  BlockedSlotRecord,
  SlotLockRecord,
} from '../types';
import {
  buildWhatsAppBookingUrl,
  buildWhatsAppMessage,
  calculateServicesTotal,
  formatCurrency,
  formatDateBR,
  formatPhoneMask,
  formatWeekdayBR,
  generateTimeSlots,
  normalizePhone,
  toDateKey,
} from '../utils/bookingUtils';
import { Icon3D } from './Icons3D';

interface BookingSectionProps {
  settings: BarbershopSettings;
  selectedServiceIds: string[];
  onToggleService: (serviceId: string) => void;
  promoIntent: boolean;
  onSetPromoIntent: (active: boolean) => void;
}

const WEEKDAY_HEADERS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function getInitialSelectableDate(workingDays: number[]): string {
  const candidate = new Date();
  for (let i = 0; i < 30; i++) {
    const check = new Date(
      candidate.getFullYear(),
      candidate.getMonth(),
      candidate.getDate() + i
    );
    if (workingDays.includes(check.getDay())) {
      return toDateKey(check);
    }
  }
  return toDateKey(candidate);
}

export const BookingSection: React.FC<BookingSectionProps> = ({
  settings,
  selectedServiceIds,
  onToggleService,
  promoIntent,
  onSetPromoIntent,
}) => {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [calendarMonth, setCalendarMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getInitialSelectableDate(settings.workingDays)
  );
  const [selectedTime, setSelectedTime] = useState<string>('');

  const [bookedSlots, setBookedSlots] = useState<SlotLockRecord[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlotRecord[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [phonePromoCheck, setPhonePromoCheck] = useState<{
    checking: boolean;
    eligible: boolean;
    reason?: string;
  }>({ checking: false, eligible: true });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] =
    useState<AppointmentRecord | null>(null);
  const [copiedMessage, setCopiedMessage] = useState(false);

  // Sync selectedDate if workingDays change and current date becomes non-working
  useEffect(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    if (!settings.workingDays.includes(dt.getDay())) {
      setSelectedDate(getInitialSelectableDate(settings.workingDays));
    }
  }, [settings.workingDays, selectedDate]);

  // Real-time slot & blocked-slot subscription for chosen date
  useEffect(() => {
    setSlotsLoading(true);
    setSelectedTime('');
    const unsub = subscribeToDayAvailability(
      selectedDate,
      (slots) => {
        setBookedSlots(slots);
        setSlotsLoading(false);
      },
      (blocked) => {
        setBlockedSlots(blocked);
      }
    );
    return () => unsub();
  }, [selectedDate]);

  // Real-time promo eligibility check when phone reaches 10-11 digits
  useEffect(() => {
    const digits = normalizePhone(customerPhone);
    if (digits.length < VALIDATION_LIMITS.PHONE_MIN_DIGITS) {
      setPhonePromoCheck({ checking: false, eligible: true });
      return;
    }

    let cancelled = false;
    setPhonePromoCheck((prev) => ({ ...prev, checking: true }));

    checkPhonePromoEligibility(digits)
      .then((result) => {
        if (!cancelled) {
          setPhonePromoCheck({
            checking: false,
            eligible: result.eligible,
            reason: result.reason,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPhonePromoCheck({ checking: false, eligible: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [customerPhone]);

  const servicesWithDynamicPrices = useMemo(() => {
    return DEFAULT_SERVICES.map((svc) => ({
      ...svc,
      price: settings.servicePrices[svc.id] ?? svc.price,
    }));
  }, [settings.servicePrices]);

  const selectedServices = useMemo(() => {
    return servicesWithDynamicPrices.filter((s) =>
      selectedServiceIds.includes(s.id)
    );
  }, [servicesWithDynamicPrices, selectedServiceIds]);

  const canApplyPromo =
    settings.promotionSettings.enabled &&
    promoIntent &&
    phonePromoCheck.eligible &&
    selectedServiceIds.length === 1 &&
    selectedServiceIds[0] === settings.promotionSettings.serviceId;

  const pricing = useMemo(() => {
    return calculateServicesTotal(
      selectedServices,
      settings.servicePrices,
      canApplyPromo,
      settings.promotionSettings
    );
  }, [selectedServices, settings.servicePrices, canApplyPromo, settings.promotionSettings]);

  const generatedSlots = useMemo(() => {
    return generateTimeSlots(settings, selectedDate);
  }, [settings, selectedDate]);

  const bookedTimeSet = useMemo(() => {
    return new Set(bookedSlots.map((s) => s.time));
  }, [bookedSlots]);

  const blockedTimeMap = useMemo(() => {
    const map = new Map<string, string>();
    blockedSlots.forEach((b) => map.set(b.time, b.reason));
    return map;
  }, [blockedSlots]);

  // Clear selectedTime if it just became booked or blocked in real time!
  useEffect(() => {
    if (!selectedTime) return;
    if (bookedTimeSet.has(selectedTime) || blockedTimeMap.has(selectedTime)) {
      setSelectedTime('');
      setSubmitError(
        'O horário que você havia selecionado acabou de ficar indisponível. Escolha outro horário.'
      );
    }
  }, [bookedTimeSet, blockedTimeMap, selectedTime]);

  // Calendar grid computation
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: { dateKey: string; day: number; disabled: boolean; isSunday: boolean }[] =
      [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push({ dateKey: '', day: 0, disabled: true, isSunday: false });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(year, month, day);
      const dateKey = toDateKey(dateObj);
      const dayOfWeek = dateObj.getDay();
      const isPast = dateKey < todayKey;
      const isWorking = settings.workingDays.includes(dayOfWeek);
      cells.push({
        dateKey,
        day,
        disabled: isPast || !isWorking,
        isSunday: dayOfWeek === 0,
      });
    }

    return cells;
  }, [calendarMonth, todayKey, settings.workingDays]);

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (honeypot.trim() !== '') {
      // Bot trap silently rejected
      return;
    }

    if (selectedServices.length === 0) {
      setSubmitError('Etapa 1: Selecione pelo menos um serviço para continuar.');
      return;
    }

    if (!selectedDate) {
      setSubmitError('Etapa 2: Selecione uma data disponível no calendário.');
      return;
    }

    if (!selectedTime) {
      setSubmitError('Etapa 3: Escolha um horário disponível.');
      return;
    }

    const trimmedName = customerName.trim();
    if (trimmedName.length < VALIDATION_LIMITS.NAME_MIN) {
      setSubmitError('Etapa 4: Informe seu nome completo.');
      return;
    }

    const phoneDigits = normalizePhone(customerPhone);
    if (phoneDigits.length < VALIDATION_LIMITS.PHONE_MIN_DIGITS) {
      setSubmitError(
        'Etapa 4: Informe um número de WhatsApp válido com DDD (ex: (11) 99999-9999).'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const booking = await createBookingTransaction({
        customerName: trimmedName,
        customerPhone: customerPhone.trim(),
        services: selectedServices.map((s) => s.name),
        serviceIds: selectedServices.map((s) => s.id),
        totalPrice: pricing.totalPrice,
        promoApplied: pricing.promoApplied,
        appointmentDate: selectedDate,
        appointmentTime: selectedTime,
      });

      setConfirmedBooking(booking);

      // Open WhatsApp ONLY after Firebase confirms atomic save
      const whatsappUrl = buildWhatsAppBookingUrl({
        customerName: booking.customerName,
        servicesLabel: booking.services.join(' + '),
        appointmentDate: booking.appointmentDate,
        appointmentTime: booking.appointmentTime,
        totalPrice: booking.totalPrice,
      });

      // Use programmatic anchor click (safe fallback link remains visible on screen)
      const anchor = document.createElement('a');
      anchor.href = whatsappUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'SLOT_TAKEN') {
        setSubmitError(
          'Este horário acabou de ser reservado por outro cliente! Por favor, escolha outro horário disponível.'
        );
        setSelectedTime('');
      } else if (msg === 'SLOT_BLOCKED') {
        setSubmitError(
          'Este horário foi bloqueado pelo barbeiro. Escolha outro horário disponível.'
        );
        setSelectedTime('');
      } else if (msg === 'COOLDOWN_ACTIVE') {
        setSubmitError(
          'Aguarde 30 segundos antes de enviar outro agendamento com o mesmo número.'
        );
      } else if (msg === 'PROMO_ALREADY_USED') {
        setSubmitError(
          'A promoção de primeiro corte já foi utilizada ou reservada para este telefone. Desative a promoção para prosseguir com o valor padrão.'
        );
        onSetPromoIntent(false);
      } else {
        setSubmitError(
          'Não foi possível concluir seu agendamento. Verifique sua conexão e tente novamente.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAfterSuccess = () => {
    setConfirmedBooking(null);
    setSelectedTime('');
    setCustomerName('');
    setCustomerPhone('');
    setSubmitError(null);
  };

  const handleCopyWhatsAppMessage = async () => {
    if (!confirmedBooking) return;
    const text = buildWhatsAppMessage({
      customerName: confirmedBooking.customerName,
      servicesLabel: confirmedBooking.services.join(' + '),
      appointmentDate: confirmedBooking.appointmentDate,
      appointmentTime: confirmedBooking.appointmentTime,
      totalPrice: confirmedBooking.totalPrice,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2500);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  };

  if (confirmedBooking) {
    const whatsappUrl = buildWhatsAppBookingUrl({
      customerName: confirmedBooking.customerName,
      servicesLabel: confirmedBooking.services.join(' + '),
      appointmentDate: confirmedBooking.appointmentDate,
      appointmentTime: confirmedBooking.appointmentTime,
      totalPrice: confirmedBooking.totalPrice,
    });

    return (
      <section
        id="agendamento"
        className="py-16 px-4 sm:px-6 max-w-4xl mx-auto"
      >
        <div className="bg-[#0B101B] border border-sky-400/40 rounded-3xl p-6 sm:p-10 neon-blue-glow text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Reserva Registrada com Sucesso
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              HORÁRIO GARANTIDO NA RÉGUA!
            </h2>
            <p className="text-sm text-slate-300 max-w-lg mx-auto">
              Seu agendamento foi salvo no sistema em tempo real e o horário está exclusivo para você.
            </p>
          </div>

          <div className="bg-[#06070A] border border-white/10 rounded-2xl p-5 max-w-md mx-auto text-left space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="text-xs text-slate-400">Código do Agendamento</span>
              <span className="font-mono-nums text-sm font-bold text-sky-400">
                {confirmedBooking.appointmentId}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Cliente</span>
              <span className="font-semibold text-white">
                {confirmedBooking.customerName}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">WhatsApp</span>
              <span className="font-mono-nums text-slate-200">
                {confirmedBooking.customerPhone}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm gap-4">
              <span className="text-slate-400">Serviço(s)</span>
              <span className="font-medium text-white text-right">
                {confirmedBooking.services.join(' + ')}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Data</span>
              <span className="font-mono-nums text-white">
                {formatDateBR(confirmedBooking.appointmentDate)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Horário</span>
              <span className="font-mono-nums font-bold text-sky-400">
                {confirmedBooking.appointmentTime}
              </span>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-white/10">
              <span className="text-sm font-medium text-slate-300">Valor Total</span>
              <span className="font-mono-nums text-xl font-bold text-emerald-400">
                {formatCurrency(confirmedBooking.totalPrice)}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto min-h-[48px] px-7 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2.5 shadow-[0_8px_24px_rgba(16,185,129,0.35)] transition-all whitespace-nowrap"
            >
              <MessageCircle className="w-5 h-5" />
              ENVIAR CONFIRMAÇÃO NO WHATSAPP
            </a>

            <button
              type="button"
              onClick={handleCopyWhatsAppMessage}
              className="w-full sm:w-auto min-h-[48px] px-5 py-3.5 rounded-xl bg-[#111827] hover:bg-[#1E293B] border border-white/15 text-slate-200 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedMessage ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  Mensagem Copiada!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copiar Mensagem
                </>
              )}
            </button>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleResetAfterSuccess}
              className="text-xs font-medium text-sky-400 hover:text-sky-300 underline underline-offset-4 cursor-pointer"
            >
              Fazer outro agendamento
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="agendamento"
      className="py-16 sm:py-24 px-4 sm:px-6 max-w-6xl mx-auto"
    >
      <div className="mb-10 text-center max-w-2xl mx-auto space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
          Agendamento Online em Tempo Real
        </p>
        <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
          RESERVE SEU HORÁRIO SEM COMPLICAÇÃO
        </h2>
        <p className="text-sm sm:text-base text-slate-400">
          Sem senha e sem cadastro. Escolha o serviço, o dia e o horário livre em tempo real.
        </p>
      </div>

      <form onSubmit={handleConfirmBooking} className="space-y-8" noValidate>
        {/* Honeypot anti-spam field (hidden from human users) */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="apb-website-field">Website</label>
          <input
            id="apb-website-field"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        {/* ETAPA 1 — ESCOLHER O SERVIÇO */}
        <div className="bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-400">
                Etapa 1 de 5
              </span>
              <h3 className="font-display text-2xl font-bold text-white">
                ESCOLHER O SERVIÇO
              </h3>
            </div>
            <span className="text-xs text-slate-400">
              Você pode selecionar um ou mais serviços
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {servicesWithDynamicPrices.map((service) => {
              const isSelected = selectedServiceIds.includes(service.id);
              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => onToggleService(service.id)}
                  className={`group flex items-center gap-3.5 p-4 rounded-xl border text-left transition-all cursor-pointer min-h-[72px] ${
                    isSelected
                      ? 'bg-blue-600/15 border-sky-400 shadow-[0_0_24px_rgba(56,189,248,0.2)]'
                      : 'bg-[#070A11] border-white/10 hover:border-blue-400/45'
                  }`}
                >
                  <Icon3D type={service.iconKey} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="font-display text-base font-bold text-white tracking-wide truncate">
                      {service.name}
                    </div>
                    <div className="font-mono-nums text-sm font-semibold text-sky-400">
                      {service.isStartingFrom ? 'A partir de ' : ''}
                      {formatCurrency(service.price)}
                    </div>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-sky-400 border-sky-300 text-[#06070A]'
                        : 'border-white/20 text-transparent'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* First-cut promo toggle when CORTE is the selected service */}
          {settings.promotionSettings.enabled &&
            selectedServiceIds.includes(settings.promotionSettings.serviceId) && (
              <div
                className={`rounded-xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  selectedServiceIds.length > 1
                    ? 'bg-slate-900/60 border-white/10 text-slate-300'
                    : canApplyPromo
                      ? 'bg-blue-950/50 border-sky-400/50 text-white'
                      : 'bg-[#070A11] border-blue-500/25 text-slate-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Flame className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm space-y-0.5">
                    <div className="font-semibold text-white">
                      Promoção Primeiro Corte (R$ 20,00 no Corte)
                    </div>
                    {selectedServiceIds.length > 1 ? (
                      <p className="text-slate-400">
                        Não acumulável com outros serviços. Deixe apenas{' '}
                        <strong className="text-white">CORTE</strong> selecionado para aplicar a promoção.
                      </p>
                    ) : !phonePromoCheck.eligible ? (
                      <p className="text-amber-300">{phonePromoCheck.reason}</p>
                    ) : (
                      <p className="text-slate-400">
                        Válida apenas uma vez por cliente no primeiro corte concluído (verificada pelo telefone).
                      </p>
                    )}
                  </div>
                </div>

                {selectedServiceIds.length === 1 && phonePromoCheck.eligible && (
                  <button
                    type="button"
                    onClick={() => onSetPromoIntent(!promoIntent)}
                    className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      promoIntent
                        ? 'bg-sky-400 text-[#06070A]'
                        : 'bg-blue-600/25 border border-sky-400/40 text-sky-300 hover:bg-blue-600/40'
                    }`}
                  >
                    {promoIntent ? 'Promoção Ativada' : 'Aplicar Promoção'}
                  </button>
                )}
              </div>
            )}
        </div>

        {/* ETAPA 2 & 3 — DATA E HORÁRIO */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* ETAPA 2 — CALENDÁRIO */}
          <div className="lg:col-span-5 bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-5 sm:p-7 flex flex-col justify-between space-y-5">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-400">
                Etapa 2 de 5
              </span>
              <h3 className="font-display text-2xl font-bold text-white">
                ESCOLHER A DATA
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Atendimento de segunda a sábado. Domingos e datas passadas ficam bloqueados.
              </p>
            </div>

            <div className="bg-[#070A11] border border-white/10 rounded-xl p-4">
              <div className="flex items-center justify-between mb-4">
                <button
                  type="button"
                  aria-label="Mês anterior"
                  onClick={() =>
                    setCalendarMonth(
                      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                    )
                  }
                  className="min-w-[40px] min-h-[40px] rounded-lg bg-[#0E1525] hover:bg-blue-600/30 border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-display text-lg font-bold tracking-wide text-white">
                  {MONTH_NAMES[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                </span>
                <button
                  type="button"
                  aria-label="Próximo mês"
                  onClick={() =>
                    setCalendarMonth(
                      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                    )
                  }
                  className="min-w-[40px] min-h-[40px] rounded-lg bg-[#0E1525] hover:bg-blue-600/30 border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center mb-2">
                {WEEKDAY_HEADERS.map((wd, idx) => (
                  <div
                    key={wd}
                    className={`text-[11px] font-semibold uppercase py-1 ${
                      idx === 0 ? 'text-red-400/70' : 'text-slate-400'
                    }`}
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((cell, idx) => {
                  if (cell.day === 0) {
                    return <div key={`empty-${idx}`} className="h-10" />;
                  }
                  const isSelected = cell.dateKey === selectedDate;
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      disabled={cell.disabled}
                      onClick={() => setSelectedDate(cell.dateKey)}
                      className={`h-10 rounded-lg font-mono-nums text-sm font-semibold transition-all flex items-center justify-center ${
                        cell.disabled
                          ? cell.isSunday
                            ? 'bg-red-950/20 text-red-400/40 cursor-not-allowed line-through'
                            : 'text-slate-600 cursor-not-allowed'
                          : isSelected
                            ? 'bg-blue-600 text-white shadow-[0_0_16px_rgba(37,99,235,0.65)] border border-sky-300 cursor-pointer'
                            : 'bg-[#0D1322] text-slate-200 hover:bg-blue-600/25 hover:border-sky-400/40 border border-white/5 cursor-pointer'
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-xs text-slate-300 bg-[#070A11] border border-white/10 rounded-xl px-4 py-3">
              <CalendarIcon className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                Data selecionada:{' '}
                <strong className="text-white capitalize">
                  {formatWeekdayBR(selectedDate)}
                </strong>{' '}
                ·{' '}
                <span className="font-mono-nums text-sky-400">
                  {formatDateBR(selectedDate)}
                </span>
              </span>
            </div>
          </div>

          {/* ETAPA 3 — HORÁRIOS */}
          <div className="lg:col-span-7 bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-5 sm:p-7 flex flex-col justify-between space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-400">
                  Etapa 3 de 5
                </span>
                <h3 className="font-display text-2xl font-bold text-white">
                  ESCOLHER O HORÁRIO
                </h3>
              </div>
              <div className="text-xs text-slate-400 font-mono-nums">
                {settings.businessHours.start} às {settings.businessHours.end} · Intervalos de {settings.businessHours.slotIntervalMinutes} min
              </div>
            </div>

            {slotsLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 py-4">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-14 rounded-xl bg-slate-800/40 animate-pulse border border-white/5"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {generatedSlots.map((slot) => {
                  const isBooked = bookedTimeSet.has(slot.time);
                  const blockedReason = blockedTimeMap.get(slot.time);
                  const isBlocked = Boolean(blockedReason);
                  const isUnavailable =
                    isBooked || isBlocked || slot.isLunchBreak || slot.isPast;
                  const isSelected = selectedTime === slot.time && !isUnavailable;

                  let statusText = 'Disponível';
                  if (isBooked) statusText = 'Reservado';
                  else if (isBlocked) statusText = 'Bloqueado';
                  else if (slot.isLunchBreak) statusText = 'Pausa';
                  else if (slot.isPast) statusText = 'Encerrado';

                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={isUnavailable}
                      title={blockedReason || statusText}
                      onClick={() => {
                        setSelectedTime(slot.time);
                        setSubmitError(null);
                      }}
                      className={`min-h-[56px] px-3 py-2 rounded-xl border text-left transition-all flex flex-col justify-center ${
                        isUnavailable
                          ? 'bg-[#07090E] border-white/5 text-slate-500 cursor-not-allowed opacity-70'
                          : isSelected
                            ? 'bg-blue-600 border-sky-300 text-white shadow-[0_0_20px_rgba(37,99,235,0.6)] cursor-pointer'
                            : 'bg-[#070A11] border-blue-500/20 text-white hover:border-sky-400 hover:bg-blue-600/15 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-nums text-sm font-bold">
                          {slot.time}
                        </span>
                        {isBooked || isBlocked ? (
                          <Lock className="w-3.5 h-3.5 text-red-400/80" />
                        ) : slot.isLunchBreak ? (
                          <Coffee className="w-3.5 h-3.5 text-amber-400/80" />
                        ) : (
                          <Clock
                            className={`w-3.5 h-3.5 ${
                              isSelected ? 'text-white' : 'text-sky-400'
                            }`}
                          />
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-medium mt-0.5 ${
                          isBooked || isBlocked
                            ? 'text-red-400/80'
                            : slot.isLunchBreak
                              ? 'text-amber-400/80'
                              : slot.isPast
                                ? 'text-slate-600'
                                : isSelected
                                  ? 'text-sky-100'
                                  : 'text-emerald-400'
                        }`}
                      >
                        {statusText}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-2 border-t border-white/10">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-400" /> Livre
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-red-400" /> Reservado / Bloqueado
              </span>
              {settings.lunchBreak.enabled && settings.lunchBreak.start && (
                <span className="inline-flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-amber-400" /> Pausa ({settings.lunchBreak.start} - {settings.lunchBreak.end})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ETAPA 4 & 5 — DADOS DO CLIENTE E CONFIRMAÇÃO */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* ETAPA 4 — DADOS */}
          <div className="lg:col-span-6 bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-5 sm:p-7 space-y-5">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-400">
                Etapa 4 de 5
              </span>
              <h3 className="font-display text-2xl font-bold text-white">
                SEUS DADOS PARA CONTATO
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Não pedimos senha nem cadastro. Apenas nome e WhatsApp para confirmação.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="customer-name"
                  className="block text-xs font-semibold text-slate-300 mb-2"
                >
                  Nome completo
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="customer-name"
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.NAME_MAX}
                    placeholder="Ex: Lucas Oliveira"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full min-h-[48px] pl-10 pr-4 py-3 rounded-xl bg-[#06070A] border border-white/15 focus:border-sky-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="customer-phone"
                  className="block text-xs font-semibold text-slate-300 mb-2"
                >
                  Telefone / WhatsApp
                </label>
                <div className="relative">
                  <MessageCircle className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="customer-phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={20}
                    placeholder="(11) 99999-9999"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(formatPhoneMask(e.target.value))}
                    className="w-full min-h-[48px] pl-10 pr-4 py-3 rounded-xl bg-[#06070A] border border-white/15 focus:border-sky-400 focus:outline-none font-mono-nums text-sm text-white placeholder:text-slate-500"
                  />
                </div>
                {phonePromoCheck.checking && (
                  <p className="text-xs text-sky-400 mt-1.5">
                    Verificando elegibilidade da promoção...
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* ETAPA 5 — CONFIRMAÇÃO */}
          <div className="lg:col-span-6 bg-[#0B0F18] border border-sky-400/35 rounded-2xl p-5 sm:p-7 flex flex-col justify-between space-y-5 neon-blue-glow">
            <div className="space-y-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-400">
                  Etapa 5 de 5
                </span>
                <h3 className="font-display text-2xl font-bold text-white">
                  RESUMO DO AGENDAMENTO
                </h3>
              </div>

              <div className="bg-[#06070A] border border-white/10 rounded-xl p-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Cliente</span>
                  <span className="font-medium text-white text-right truncate">
                    {customerName.trim() || 'Não informado'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">WhatsApp</span>
                  <span className="font-mono-nums text-slate-200">
                    {customerPhone.trim() || 'Não informado'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Serviço(s)</span>
                  <span className="font-medium text-white text-right">
                    {selectedServices.length > 0
                      ? selectedServices.map((s) => s.name).join(' + ')
                      : 'Nenhum selecionado'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Data</span>
                  <span className="font-mono-nums text-white">
                    {formatDateBR(selectedDate)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Horário</span>
                  <span className="font-mono-nums font-bold text-sky-400">
                    {selectedTime || 'Selecione na Etapa 3'}
                  </span>
                </div>
                {pricing.promoApplied && (
                  <div className="flex justify-between gap-4 text-emerald-400 text-xs pt-1">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Sparkles className="w-3.5 h-3.5" /> Promoção 1º Corte
                    </span>
                    <span className="font-mono-nums">
                      -{formatCurrency(pricing.discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-3 border-t border-white/10">
                  <span className="font-semibold text-white">Valor Total</span>
                  <span className="font-mono-nums text-2xl font-bold text-sky-400">
                    {formatCurrency(pricing.totalPrice)}
                  </span>
                </div>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs sm:text-sm"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[54px] px-6 py-4 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-sky-500 hover:from-blue-500 hover:to-sky-400 disabled:opacity-60 disabled:cursor-not-allowed text-white font-display text-lg font-bold tracking-wider shadow-[0_10px_30px_rgba(37,99,235,0.45)] active:scale-[0.99] transition-all cursor-pointer"
            >
              {isSubmitting ? 'CONFIRMANDO NO SISTEMA...' : 'CONFIRMAR AGENDAMENTO'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};
