import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  DollarSign,
  Globe,
  Lock,
  LogOut,
  MessageCircle,
  Save,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react';
import { DEFAULT_SERVICES, VALIDATION_LIMITS } from '../constants';
import {
  auth,
  db,
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  googleProvider,
  isFirebaseConfigured,
  PRIMARY_ADMIN_EMAIL,
} from '../firebase';
import {
  adminBlockSlot,
  adminCancelAppointment,
  adminCompleteAppointment,
  adminConfirmAppointment,
  adminSaveSettings,
  adminUnblockSlot,
  subscribeToAdminAppointments,
  subscribeToAllBlockedSlots,
} from '../services/bookingService';
import type {
  AppointmentRecord,
  AppointmentStatus,
  BarbershopSettings,
  BlockedSlotRecord,
} from '../types';
import {
  formatCurrency,
  formatDateBR,
  generateTimeSlots,
  normalizePhone,
  parseDateKey,
  toDateKey,
} from '../utils/bookingUtils';

interface AdminPanelProps {
  settings: BarbershopSettings;
  onExitAdmin: () => void;
}

type AdminTab = 'appointments' | 'blocks' | 'settings' | 'customers' | 'publish';
type PeriodFilter = 'day' | 'week' | 'month' | 'all';

const WEEKDAY_LABELS = [
  { id: 1, label: 'Seg' },
  { id: 2, label: 'Ter' },
  { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' },
  { id: 5, label: 'Sex' },
  { id: 6, label: 'Sáb' },
  { id: 0, label: 'Dom' },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  settings,
  onExitAdmin,
}) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('appointments');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('day');
  const [customDateFilter, setCustomDateFilter] = useState<string>(() =>
    toDateKey(new Date())
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');

  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlotRecord[]>([]);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Manual block form
  const [blockDate, setBlockDate] = useState<string>(() => toDateKey(new Date()));
  const [blockTime, setBlockTime] = useState<string>('12:00');
  const [blockReason, setBlockReason] = useState<string>('Compromisso externo');

  // Editable settings draft
  const [draftSettings, setDraftSettings] = useState<BarbershopSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  // Listen to Firebase Auth state & verify admin role
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setIsAuthorizedAdmin(false);
        setAuthLoading(false);
        return;
      }

      try {
        const isPrimary =
          Boolean(currentUser.emailVerified) &&
          currentUser.email === PRIMARY_ADMIN_EMAIL;

        if (isPrimary) {
          setIsAuthorizedAdmin(true);
        } else {
          const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
          setIsAuthorizedAdmin(adminDoc.exists() && Boolean(currentUser.emailVerified));
        }
      } catch {
        setIsAuthorizedAdmin(false);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsub();
  }, []);

  // Subscribe to admin collections ONLY after admin authorization is confirmed
  useEffect(() => {
    if (!isAuthorizedAdmin) return;

    const unsubAppts = subscribeToAdminAppointments((data) => {
      setAppointments(data);
    });
    const unsubBlocked = subscribeToAllBlockedSlots((data) => {
      setBlockedSlots(data);
    });

    return () => {
      unsubAppts();
      unsubBlocked();
    };
  }, [isAuthorizedAdmin]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Erro ao autenticar com Google.';
      setAuthError(msg);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const showToast = (msg: string) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(null), 3500);
  };

  const todayKey = useMemo(() => toDateKey(new Date()), []);

  // Filtered appointments by period, search, and status
  const filteredAppointments = useMemo(() => {
    const refDate = parseDateKey(customDateFilter || todayKey);
    const refDay = refDate.getDay();
    const weekStart = new Date(refDate);
    weekStart.setDate(refDate.getDate() - (refDay === 0 ? 6 : refDay - 1));
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);

    const weekStartKey = toDateKey(weekStart);
    const weekEndKey = toDateKey(weekEnd);
    const monthPrefix = (customDateFilter || todayKey).slice(0, 7);

    return appointments.filter((appt) => {
      if (periodFilter === 'day' && appt.appointmentDate !== customDateFilter) {
        return false;
      }
      if (
        periodFilter === 'week' &&
        (appt.appointmentDate < weekStartKey || appt.appointmentDate > weekEndKey)
      ) {
        return false;
      }
      if (
        periodFilter === 'month' &&
        !appt.appointmentDate.startsWith(monthPrefix)
      ) {
        return false;
      }

      if (statusFilter !== 'all' && appt.status !== statusFilter) {
        return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchName = appt.customerName.toLowerCase().includes(q);
        const matchPhone = appt.customerPhone.toLowerCase().includes(q);
        const matchId = appt.appointmentId.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchId) return false;
      }

      return true;
    });
  }, [appointments, periodFilter, customDateFilter, todayKey, statusFilter, searchTerm]);

  // Metrics for filtered period
  const metrics = useMemo(() => {
    const active = filteredAppointments.filter((a) => a.status !== 'cancelled');
    const completed = filteredAppointments.filter((a) => a.status === 'completed');
    const upcoming = filteredAppointments.filter(
      (a) =>
        (a.status === 'pending' || a.status === 'confirmed') &&
        a.appointmentDate >= todayKey
    );
    const estimatedRevenue = active.reduce((sum, a) => sum + (a.totalPrice || 0), 0);

    return {
      totalCount: active.length,
      upcomingCount: upcoming.length,
      completedCount: completed.length,
      estimatedRevenue,
    };
  }, [filteredAppointments, todayKey]);

  // Customer history aggregated by normalized phone
  const customerHistory = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string;
        totalBookings: number;
        completedCount: number;
        cancelledCount: number;
        totalSpent: number;
        lastDate: string;
      }
    >();

    appointments.forEach((appt) => {
      const digits = normalizePhone(appt.customerPhone) || appt.phoneHash;
      const existing = map.get(digits);
      const isCompleted = appt.status === 'completed';
      const isCancelled = appt.status === 'cancelled';

      if (!existing) {
        map.set(digits, {
          key: digits,
          name: appt.customerName,
          phone: appt.customerPhone,
          totalBookings: 1,
          completedCount: isCompleted ? 1 : 0,
          cancelledCount: isCancelled ? 1 : 0,
          totalSpent: isCancelled ? 0 : appt.totalPrice,
          lastDate: appt.appointmentDate,
        });
      } else {
        existing.totalBookings += 1;
        if (isCompleted) existing.completedCount += 1;
        if (isCancelled) existing.cancelledCount += 1;
        if (!isCancelled) existing.totalSpent += appt.totalPrice;
        if (appt.appointmentDate > existing.lastDate) {
          existing.lastDate = appt.appointmentDate;
          existing.name = appt.customerName;
        }
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      b.lastDate.localeCompare(a.lastDate)
    );
  }, [appointments]);

  const availableTimesForBlock = useMemo(() => {
    return generateTimeSlots(settings, blockDate).map((s) => s.time);
  }, [settings, blockDate]);

  const handleConfirm = async (appt: AppointmentRecord) => {
    setBusyId(appt.appointmentId);
    try {
      await adminConfirmAppointment(appt.appointmentId);
      showToast(`Agendamento ${appt.appointmentId} confirmado!`);
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = async (appt: AppointmentRecord) => {
    setBusyId(appt.appointmentId);
    try {
      await adminCompleteAppointment(appt);
      showToast(`Cliente ${appt.customerName} marcado como atendido!`);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (appt: AppointmentRecord) => {
    setBusyId(appt.appointmentId);
    try {
      await adminCancelAppointment(appt);
      showToast(
        `Agendamento cancelado e horário ${appt.appointmentTime} liberado automaticamente.`
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleBlockSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockDate || !blockTime) return;
    setBusyId('block-form');
    try {
      await adminBlockSlot(blockDate, blockTime, blockReason);
      showToast(`Horário ${formatDateBR(blockDate)} às ${blockTime} bloqueado.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUnblockSlot = async (slotId: string) => {
    setBusyId(slotId);
    try {
      await adminUnblockSlot(slotId);
      showToast('Bloqueio removido. Horário disponível novamente.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      draftSettings.lunchBreak.enabled &&
      (!draftSettings.lunchBreak.start || !draftSettings.lunchBreak.end)
    ) {
      showToast('Informe o horário de início e fim da pausa/almoço.');
      return;
    }
    setSavingSettings(true);
    try {
      await adminSaveSettings(draftSettings);
      showToast('Configurações da barbearia salvas no Firestore!');
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleWorkingDay = (dayId: number) => {
    setDraftSettings((prev) => {
      const exists = prev.workingDays.includes(dayId);
      const nextDays = exists
        ? prev.workingDays.filter((d) => d !== dayId)
        : [...prev.workingDays, dayId];
      if (nextDays.length === 0) return prev;
      return { ...prev, workingDays: nextDays };
    });
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#06070A] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-sky-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-400">Verificando sessão administrativa...</p>
        </div>
      </div>
    );
  }

  if (!user || !isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-[#06070A] text-slate-100 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-[#0B0F18] border border-blue-500/30 rounded-3xl p-6 sm:p-8 space-y-6 neon-blue-glow">
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex items-center gap-2 text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para o site de agendamentos
          </button>

          <div className="space-y-2">
            <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-sky-400/40 text-sky-400 flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="font-display text-3xl font-bold text-white">
              PAINEL ADMINISTRATIVO
            </h1>
            <p className="text-sm text-slate-400">
              Área restrita para gestão da American Pie Barber. Clientes agendam diretamente no site sem precisar de login.
            </p>
          </div>

          {user && !isAuthorizedAdmin ? (
            <div className="p-4 rounded-xl bg-red-950/50 border border-red-500/40 space-y-3">
              <div className="flex items-start gap-2.5 text-red-200 text-sm">
                <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Acesso Negado</p>
                  <p className="text-xs text-red-200/80 mt-1">
                    A conta <strong className="text-white">{user.email}</strong> não possui permissão de administrador.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sair e entrar com conta autorizada
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {authError && (
                <p className="text-xs text-red-400 bg-red-950/40 border border-red-500/30 rounded-lg p-3">
                  {authError}
                </p>
              )}
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full min-h-[50px] px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-[0_8px_24px_rgba(37,99,235,0.4)] transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-5 h-5" />
                Entrar com Google (Administrador)
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                Autenticação protegida via Firebase Authentication.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#06070A] text-slate-100 pb-16">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 bg-[#07090F]/95 backdrop-blur-md border-b border-blue-500/20 px-4 sm:px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExitAdmin}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-[#0E1422] hover:bg-blue-600/20 border border-white/10 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Site
            </button>
            <div>
              <h1 className="font-display text-xl font-bold text-white tracking-wide">
                ADMIN · AMERICAN PIE BARBER
              </h1>
              <p className="text-[11px] text-slate-400 truncate max-w-[220px] sm:max-w-none">
                {user.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-red-950/40 hover:bg-red-900/50 border border-red-500/30 text-red-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {actionMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-400/40 text-emerald-200 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{actionMessage}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 p-1.5 bg-[#0B0F18] border border-white/10 rounded-2xl">
          {[
            { id: 'appointments', label: 'Agendamentos', icon: Calendar },
            { id: 'blocks', label: 'Bloqueios & Almoço', icon: Coffee },
            { id: 'settings', label: 'Horários & Preços', icon: Settings },
            { id: 'customers', label: 'Histórico de Clientes', icon: Users },
            { id: 'publish', label: 'Firebase & Publicação', icon: Globe },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as AdminTab)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white shadow-[0_4px_16px_rgba(37,99,235,0.4)]'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: APPOINTMENTS */}
        {activeTab === 'appointments' && (
          <div className="space-y-6">
            {/* Period & Search Controls */}
            <div className="bg-[#0B0F18] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'day', label: 'Dia' },
                    { id: 'week', label: 'Semana' },
                    { id: 'month', label: 'Mês' },
                    { id: 'all', label: 'Todos' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPeriodFilter(p.id)}
                    className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      periodFilter === p.id
                        ? 'bg-sky-400 text-[#06070A]'
                        : 'bg-[#06070A] border border-white/10 text-slate-300 hover:border-sky-400/40'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}

                {periodFilter !== 'all' && (
                  <input
                    type="date"
                    value={customDateFilter}
                    onChange={(e) => setCustomDateFilter(e.target.value)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#06070A] border border-white/15 text-xs font-mono-nums text-white"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'all' | AppointmentStatus)
                  }
                  className="min-h-[40px] px-3 py-2 rounded-lg bg-[#06070A] border border-white/15 text-xs text-white"
                >
                  <option value="all">Todos os status</option>
                  <option value="pending">Pendentes</option>
                  <option value="confirmed">Confirmados</option>
                  <option value="completed">Atendidos</option>
                  <option value="cancelled">Cancelados</option>
                </select>

                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar nome, telefone ou código..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg bg-[#06070A] border border-white/15 text-xs text-white placeholder:text-slate-500"
                  />
                </div>
              </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-4 sm:p-5">
                <span className="text-xs text-slate-400">Agendamentos Ativos</span>
                <div className="font-mono-nums text-3xl font-bold text-white mt-1">
                  {metrics.totalCount}
                </div>
              </div>
              <div className="bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-4 sm:p-5">
                <span className="text-xs text-slate-400">Próximos Atendimentos</span>
                <div className="font-mono-nums text-3xl font-bold text-sky-400 mt-1">
                  {metrics.upcomingCount}
                </div>
              </div>
              <div className="bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-4 sm:p-5">
                <span className="text-xs text-slate-400">Clientes Atendidos</span>
                <div className="font-mono-nums text-3xl font-bold text-emerald-400 mt-1">
                  {metrics.completedCount}
                </div>
              </div>
              <div className="bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-4 sm:p-5">
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5 text-sky-400" />
                  Faturamento Estimado
                </span>
                <div className="font-mono-nums text-2xl sm:text-3xl font-bold text-white mt-1">
                  {formatCurrency(metrics.estimatedRevenue)}
                </div>
              </div>
            </div>

            {/* Appointments List */}
            {filteredAppointments.length === 0 ? (
              <div className="bg-[#0B0F18] border border-white/10 rounded-2xl p-10 text-center space-y-2">
                <Calendar className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm font-medium text-slate-300">
                  Nenhum agendamento encontrado para este filtro.
                </p>
                <p className="text-xs text-slate-500">
                  Altere o período ou aguarde novas reservas em tempo real.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAppointments.map((appt) => {
                  const isBusy = busyId === appt.appointmentId;
                  const waDirectUrl = `https://wa.me/55${normalizePhone(appt.customerPhone)}`;

                  const statusMap: Record<
                    AppointmentStatus,
                    { label: string; colorClass: string }
                  > = {
                    pending: {
                      label: 'Pendente',
                      colorClass: 'text-amber-300 bg-amber-500/15 border-amber-400/30',
                    },
                    confirmed: {
                      label: 'Confirmado',
                      colorClass: 'text-sky-300 bg-sky-500/15 border-sky-400/30',
                    },
                    completed: {
                      label: 'Atendido',
                      colorClass:
                        'text-emerald-300 bg-emerald-500/15 border-emerald-400/30',
                    },
                    cancelled: {
                      label: 'Cancelado',
                      colorClass: 'text-red-300 bg-red-500/15 border-red-400/30',
                    },
                  };

                  const st = statusMap[appt.status];

                  return (
                    <div
                      key={appt.appointmentId}
                      className="bg-[#0B0F18] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5 text-xs">
                          <span className="font-mono-nums font-bold text-sky-400">
                            {formatDateBR(appt.appointmentDate)} · {appt.appointmentTime}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="font-mono-nums text-slate-400">
                            {appt.appointmentId}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${st.colorClass}`}
                          >
                            {st.label}
                          </span>
                          {appt.promoApplied && (
                            <span className="text-[11px] font-semibold text-amber-300">
                              Promo 1º Corte
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="text-base font-bold text-white">
                            {appt.customerName}
                          </h3>
                          <a
                            href={waDirectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-mono-nums text-emerald-400 hover:underline"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            {appt.customerPhone}
                          </a>
                        </div>

                        <div className="text-xs text-slate-300">
                          Serviços:{' '}
                          <strong className="text-white">
                            {appt.services.join(' + ')}
                          </strong>{' '}
                          ·{' '}
                          <span className="font-mono-nums font-bold text-sky-400">
                            {formatCurrency(appt.totalPrice)}
                          </span>
                        </div>
                      </div>

                      {appt.status !== 'cancelled' && appt.status !== 'completed' && (
                        <div className="flex flex-wrap items-center gap-2">
                          {appt.status === 'pending' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleConfirm(appt)}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Confirmar
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleComplete(appt)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Marcar Atendido
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleCancel(appt)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-red-950/60 hover:bg-red-900/70 border border-red-500/40 text-red-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancelar e Liberar
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: BLOCKS & LUNCH BREAK */}
        {activeTab === 'blocks' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Configurable 30-min Lunch / Pause Break */}
            <form
              onSubmit={handleSaveSettings}
              className="bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-5 sm:p-6 space-y-5"
            >
              <div>
                <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                  <Coffee className="w-5 h-5 text-amber-400" />
                  INTERVALO DE ALMOÇO / PAUSA
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Configure o início e o fim do intervalo diário. Os horários correspondentes serão bloqueados automaticamente na agenda pública.
                </p>
              </div>

              <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#06070A] border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSettings.lunchBreak.enabled}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      lunchBreak: {
                        ...prev.lunchBreak,
                        enabled: e.target.checked,
                      },
                    }))
                  }
                  className="w-4 h-4 accent-blue-500"
                />
                <span className="text-sm font-medium text-white">
                  Ativar bloqueio automático de intervalo/almoço
                </span>
              </label>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Início do intervalo
                  </label>
                  <input
                    type="time"
                    value={draftSettings.lunchBreak.start}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        lunchBreak: { ...prev.lunchBreak, start: e.target.value },
                      }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#06070A] border border-white/15 font-mono-nums text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Fim do intervalo
                  </label>
                  <input
                    type="time"
                    value={draftSettings.lunchBreak.end}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        lunchBreak: { ...prev.lunchBreak, end: e.target.value },
                      }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#06070A] border border-white/15 font-mono-nums text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savingSettings ? 'Salvando...' : 'Salvar Intervalo'}
              </button>
            </form>

            {/* Manual Slot Blocking */}
            <div className="bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                  <Lock className="w-5 h-5 text-red-400" />
                  BLOQUEIO MANUAL DE HORÁRIO
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Bloqueie horários específicos para folgas, compromissos ou atendimento presencial.
                </p>
              </div>

              <form onSubmit={handleBlockSlot} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Data</label>
                    <input
                      type="date"
                      value={blockDate}
                      onChange={(e) => setBlockDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#06070A] border border-white/15 font-mono-nums text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Horário</label>
                    <select
                      value={blockTime}
                      onChange={(e) => setBlockTime(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#06070A] border border-white/15 font-mono-nums text-sm text-white"
                    >
                      {availableTimesForBlock.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Motivo</label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.REASON_MAX}
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    placeholder="Ex: Pausa / Atendimento presencial"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#06070A] border border-white/15 text-sm text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyId === 'block-form'}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  Bloquear Horário
                </button>
              </form>

              <div className="space-y-2 pt-3 border-t border-white/10">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Horários Bloqueados ({blockedSlots.length})
                </h3>
                {blockedSlots.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Nenhum horário bloqueado manualmente.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {blockedSlots.map((b) => (
                      <div
                        key={b.slotId}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#06070A] border border-white/10 text-xs"
                      >
                        <div>
                          <span className="font-mono-nums font-bold text-white">
                            {formatDateBR(b.date)} · {b.time}
                          </span>
                          <p className="text-slate-400 mt-0.5">{b.reason}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleUnblockSlot(b.slotId)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          Liberar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SETTINGS & PRICES */}
        {activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-5 sm:p-7 space-y-7"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                DIAS, HORÁRIOS E VALORES
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Alterações refletem em tempo real na tela de agendamento dos clientes.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Working days */}
              <div className="space-y-3">
                <label className="block text-sm font-semibold text-white">
                  Dias de Funcionamento
                </label>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAY_LABELS.map((wd) => {
                    const active = draftSettings.workingDays.includes(wd.id);
                    return (
                      <button
                        key={wd.id}
                        type="button"
                        onClick={() => toggleWorkingDay(wd.id)}
                        className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-blue-600 border-sky-400 text-white'
                            : 'bg-[#06070A] border-white/10 text-slate-400'
                        }`}
                      >
                        {wd.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hours */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Abertura
                  </label>
                  <input
                    type="time"
                    value={draftSettings.businessHours.start}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        businessHours: {
                          ...prev.businessHours,
                          start: e.target.value,
                        },
                      }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#06070A] border border-white/15 font-mono-nums text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Encerramento
                  </label>
                  <input
                    type="time"
                    value={draftSettings.businessHours.end}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        businessHours: {
                          ...prev.businessHours,
                          end: e.target.value,
                        },
                      }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#06070A] border border-white/15 font-mono-nums text-sm text-white"
                  />
                </div>
              </div>
            </div>

            {/* Service Prices */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <h3 className="text-sm font-semibold text-white">
                Valores dos Serviços (R$)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {DEFAULT_SERVICES.map((svc) => (
                  <div
                    key={svc.id}
                    className="bg-[#06070A] border border-white/10 rounded-xl p-3.5"
                  >
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {svc.name}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={draftSettings.servicePrices[svc.id] ?? svc.price}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setDraftSettings((prev) => ({
                          ...prev,
                          servicePrices: {
                            ...prev.servicePrices,
                            [svc.id]: val,
                          },
                        }));
                      }}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0D1322] border border-white/15 font-mono-nums text-sm text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Promotion settings */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  Promoção Primeiro Corte
                </h3>
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSettings.promotionSettings.enabled}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        promotionSettings: {
                          ...prev.promotionSettings,
                          enabled: e.target.checked,
                        },
                      }))
                    }
                    className="w-4 h-4 accent-blue-500"
                  />
                  Promoção Ativa
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Valor Promocional (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draftSettings.promotionSettings.promoPrice}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        promotionSettings: {
                          ...prev.promotionSettings,
                          promoPrice: Number(e.target.value) || 0,
                        },
                      }))
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#06070A] border border-white/15 font-mono-nums text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Valor Original (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draftSettings.promotionSettings.originalPrice}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        promotionSettings: {
                          ...prev.promotionSettings,
                          originalPrice: Number(e.target.value) || 0,
                        },
                      }))
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#06070A] border border-white/15 font-mono-nums text-sm text-white"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingSettings ? 'Salvando Configurações...' : 'Salvar Todas as Configurações'}
            </button>
          </form>
        )}

        {/* TAB 4: CUSTOMER HISTORY */}
        {activeTab === 'customers' && (
          <div className="bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                HISTÓRICO DE CLIENTES ({customerHistory.length})
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Controle automático de frequência, primeiro corte concluído e retorno.
              </p>
            </div>

            {customerHistory.length === 0 ? (
              <p className="text-sm text-slate-500 py-6">
                Nenhum cliente registrado ainda.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-xs text-slate-400">
                      <th className="py-3 pr-4">Cliente</th>
                      <th className="py-3 pr-4">WhatsApp</th>
                      <th className="py-3 pr-4">Reservas</th>
                      <th className="py-3 pr-4">Atendidos</th>
                      <th className="py-3 pr-4">Última Data</th>
                      <th className="py-3">Total Estimado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {customerHistory.map((cust) => (
                      <tr key={cust.key} className="hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-semibold text-white">
                          {cust.name}
                        </td>
                        <td className="py-3 pr-4 font-mono-nums text-emerald-400">
                          {cust.phone}
                        </td>
                        <td className="py-3 pr-4 font-mono-nums text-slate-200">
                          {cust.totalBookings}
                        </td>
                        <td className="py-3 pr-4 font-mono-nums text-sky-400">
                          {cust.completedCount}
                        </td>
                        <td className="py-3 pr-4 font-mono-nums text-slate-300">
                          {formatDateBR(cust.lastDate)}
                        </td>
                        <td className="py-3 font-mono-nums font-bold text-white">
                          {formatCurrency(cust.totalSpent)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: FIREBASE & PUBLICATION */}
        {activeTab === 'publish' && (
          <div className="bg-[#0B0F18] border border-blue-500/20 rounded-2xl p-5 sm:p-7 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                CONEXÃO FIREBASE & PUBLICAÇÃO PÚBLICA
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Status da integração em tempo real e orientações para publicar o link oficial da barbearia.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#06070A] border border-white/10">
                <span className="text-xs text-slate-400">Status da Conexão</span>
                <p className="text-sm font-bold text-emerald-400 mt-1">
                  {isFirebaseConfigured ? 'Conectado ao Firebase' : 'Não configurado'}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#06070A] border border-white/10">
                <span className="text-xs text-slate-400">Projeto Firebase</span>
                <p className="font-mono-nums text-xs text-white mt-1 break-all">
                  {FIREBASE_PROJECT_ID}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#06070A] border border-white/10">
                <span className="text-xs text-slate-400">Banco Firestore</span>
                <p className="font-mono-nums text-xs text-sky-400 mt-1 break-all">
                  {FIRESTORE_DATABASE_ID}
                </p>
              </div>
            </div>

            <div className="bg-[#06070A] border border-white/10 rounded-xl p-5 space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <h3 className="font-display text-lg font-bold text-white">
                Como disponibilizar o link público para seus clientes:
              </h3>
              <ol className="list-decimal pl-5 space-y-2">
                <li>
                  <strong>Publicação direta no AI Studio:</strong> Clique em <em>Share / Deploy</em> no topo do AI Studio para gerar seu link público definitivo e colocar na bio do Instagram (@americanpiebarberofc).
                </li>
                <li>
                  <strong>Firebase Hosting (opcional com domínio próprio):</strong> Execute <code className="text-sky-400">npm run build</code> e depois <code className="text-sky-400">npx firebase-tools deploy --only hosting,firestore:rules</code>.
                </li>
                <li>
                  <strong>Segurança ativa:</strong> As regras do Firestore garantem reservas atômicas via transação, impedem dois clientes no mesmo horário e mantêm nomes e telefones acessíveis apenas para você no painel administrativo.
                </li>
              </ol>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
