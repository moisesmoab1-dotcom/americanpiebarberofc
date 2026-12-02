import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  Flame,
  MapPin,
  Navigation,
  Scissors,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { BookingSection } from './components/BookingSection';
import { HaircutCarousel } from './components/HaircutCarousel';
import { Icon3D } from './components/Icons3D';
import {
  BRAND_LOGO_URL,
  DEFAULT_SERVICES,
  DEFAULT_SETTINGS,
  HERO_BACKDROP_URL,
  INSTAGRAM_LINK,
  MAPS_LINK,
  WHATSAPP_LINK,
} from './constants';
import { isFirebaseConfigured, testConnection } from './firebase';
import { subscribeToSettings } from './services/bookingService';
import type { BarbershopSettings } from './types';
import { calculateServicesTotal, formatCurrency } from './utils/bookingUtils';

export default function App() {
  const [viewMode, setViewMode] = useState<'public' | 'admin'>(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#admin') {
      return 'admin';
    }
    return 'public';
  });

  const [settings, setSettings] = useState<BarbershopSettings>(DEFAULT_SETTINGS);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(['corte']);
  const [promoIntent, setPromoIntent] = useState<boolean>(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [firebaseOnline, setFirebaseOnline] = useState<boolean>(true);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setFirebaseOnline(false);
      return;
    }

    testConnection().then((ok) => {
      setFirebaseOnline(ok);
    });

    const unsub = subscribeToSettings((liveSettings) => {
      setSettings(liveSettings);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#admin') {
        setViewMode('admin');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openAdminView = () => {
    window.history.replaceState(null, '', '#admin');
    setViewMode('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const exitAdminView = () => {
    window.history.replaceState(null, '', '#top');
    setViewMode('public');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleService = (serviceId: string) => {
    setSelectedServiceIds((prev) => {
      if (prev.includes(serviceId)) {
        const next = prev.filter((id) => id !== serviceId);
        if (serviceId === settings.promotionSettings.serviceId) {
          setPromoIntent(false);
        }
        return next;
      }
      const next = [...prev, serviceId];
      if (next.length > 1) {
        // Never stack promo automatically with other services
        setPromoIntent(false);
      }
      return next;
    });
  };

  const scrollToBooking = () => {
    const el = document.getElementById('agendamento');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleActivatePromo = () => {
    setSelectedServiceIds([settings.promotionSettings.serviceId || 'corte']);
    setPromoIntent(true);
    scrollToBooking();
  };

  const servicesWithPrices = useMemo(() => {
    return DEFAULT_SERVICES.map((svc) => ({
      ...svc,
      price: settings.servicePrices[svc.id] ?? svc.price,
    }));
  }, [settings.servicePrices]);

  const selectedServicesList = useMemo(() => {
    return servicesWithPrices.filter((s) => selectedServiceIds.includes(s.id));
  }, [servicesWithPrices, selectedServiceIds]);

  const summaryPricing = useMemo(() => {
    const canPreviewPromo =
      promoIntent &&
      settings.promotionSettings.enabled &&
      selectedServiceIds.length === 1 &&
      selectedServiceIds[0] === settings.promotionSettings.serviceId;
    return calculateServicesTotal(
      selectedServicesList,
      settings.servicePrices,
      canPreviewPromo,
      settings.promotionSettings
    );
  }, [selectedServicesList, settings, promoIntent, selectedServiceIds]);

  if (viewMode === 'admin') {
    return <AdminPanel settings={settings} onExitAdmin={exitAdminView} />;
  }

  return (
    <div id="top" className="min-h-screen bg-[#06070A] text-slate-100 flex flex-col">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#06070A]/90 backdrop-blur-md border-b border-blue-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-base sm:text-lg font-bold tracking-wider text-white whitespace-nowrap shrink-0 hover:text-sky-400 transition-colors"
          >
            AMERICAN PIE BARBER
          </a>

          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
          >
            <a
              href="#cortes"
              className="hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              Cortes
            </a>
            <a
              href="#servicos"
              className="hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              Serviços
            </a>
            <a
              href="#localizacao"
              className="hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              Localização
            </a>
            <button
              type="button"
              onClick={openAdminView}
              className="hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={scrollToBooking}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold shadow-[0_0_20px_rgba(37,99,235,0.45)] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              Agendar
            </button>
          </div>
        </div>
      </header>

      {/* Firebase Connection Notice (only shown if offline or unconfigured) */}
      {(!isFirebaseConfigured || !firebaseOnline) && (
        <div className="bg-amber-950/70 border-b border-amber-400/40 px-4 py-3 text-center text-xs sm:text-sm text-amber-100">
          <strong className="text-amber-300">Conexão Firebase Pendente:</strong>{' '}
          Verifique o arquivo <code>firebase-applet-config.json</code> ou sua conexão com a internet para ativar os agendamentos em tempo real.
        </div>
      )}

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden border-b border-blue-500/20">
          {!backdropFailed && (
            <img
              src={HERO_BACKDROP_URL}
              alt=""
              aria-hidden="true"
              onError={() => setBackdropFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none select-none"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#06070A]/80 via-[#06070A]/88 to-[#06070A] pointer-events-none" />

          {/* Discreet American vintage stripe & star accent */}
          <div className="relative h-1.5 w-full american-stripe-line opacity-85" />

          <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-10 pb-16 sm:pt-14 sm:pb-24 flex flex-col items-center text-center">
            {/* Discreet stars framing */}
            <div className="flex items-center gap-3 text-sky-400/80 mb-5" aria-hidden="true">
              <Star className="w-3.5 h-3.5 fill-sky-400/60" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.26em] text-slate-300">
                Classic American Style · Barber Shop
              </span>
              <Star className="w-3.5 h-3.5 fill-sky-400/60" />
            </div>

            {/* Official Logo PNG centered and large at top */}
            <div className="mb-8 relative flex items-center justify-center">
              <div
                className="absolute inset-0 rounded-full bg-blue-600/20 blur-3xl scale-90 pointer-events-none"
                aria-hidden="true"
              />
              {!logoFailed ? (
                <img
                  src={BRAND_LOGO_URL}
                  alt="Emblema Vintage American Pie Barber Shop"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="relative w-56 sm:w-72 md:w-80 h-auto object-contain drop-shadow-[0_14px_32px_rgba(37,99,235,0.45)]"
                />
              ) : (
                <div className="w-56 h-56 rounded-full border-2 border-sky-400/50 bg-[#0B111E] flex flex-col items-center justify-center p-6">
                  <Scissors className="w-12 h-12 text-sky-400 mb-2" />
                  <span className="font-display text-2xl font-bold text-white">
                    AMERICAN PIE BARBER
                  </span>
                </div>
              )}
            </div>

            {/* Main Headline */}
            <h1
              className="font-display font-bold tracking-tight text-white max-w-4xl mb-5 leading-[1.08]"
              style={{
                fontSize: 'clamp(2.1rem, 4.4vw, 3.65rem)',
                textWrap: 'balance',
              }}
            >
              💈 SEU ESTILO MERECE RESPEITO. SEU VISUAL MERECE{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-300 via-blue-400 to-sky-400">
                AMERICAN PIE!
              </span>{' '}
              🇺🇸
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed mb-9">
              &ldquo;Muito mais que um corte, uma experiência de estilo, atitude e personalidade. Aqui você sai na régua! 🔥✂️&rdquo;
            </p>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={scrollToBooking}
              className="group min-h-[56px] px-8 sm:px-10 py-4 rounded-2xl bg-gradient-to-r from-blue-600 via-blue-500 to-sky-500 hover:from-blue-500 hover:to-sky-400 text-white font-display text-lg sm:text-xl font-bold tracking-wider shadow-[0_12px_36px_rgba(37,99,235,0.5)] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-3 cursor-pointer"
            >
              AGENDAR MEU HORÁRIO
              <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
            </button>

            {/* Quick Operating Strip */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-sky-400" />
                Seg a Sáb · {settings.businessHours.start} às {settings.businessHours.end}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sky-400" />
                Agendamento sem senha ou cadastro
              </span>
            </div>
          </div>
        </section>

        {/* HAIRCUT CAROUSEL */}
        <HaircutCarousel />

        {/* FEATURED PROMOTION SECTION */}
        <section className="py-10 sm:py-14 px-4 sm:px-6 max-w-6xl mx-auto">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#070B14] via-[#0A1326] to-[#05060A] border border-sky-400/45 p-6 sm:p-10 md:p-12 neon-blue-glow">
            {/* Subtle neon blue radial accent */}
            <div
              className="pointer-events-none absolute -right-24 -top-24 w-72 h-72 rounded-full bg-blue-600/20 blur-3xl"
              aria-hidden="true"
            />

            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                <Icon3D type="promo" size="lg" />
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-[0.18em] text-amber-400">
                    <Flame className="w-4 h-4" />
                    PROMOÇÃO ESPECIAL!
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight leading-tight">
                    SEU PRIMEIRO CORTE POR APENAS{' '}
                    <span className="text-sky-400">
                      {formatCurrency(settings.promotionSettings.promoPrice)}!
                    </span>
                  </h2>
                  <p className="text-base sm:text-lg text-slate-200 font-medium">
                    De{' '}
                    <span className="line-through text-slate-400 font-mono-nums">
                      {formatCurrency(settings.promotionSettings.originalPrice)}
                    </span>{' '}
                    por{' '}
                    <span className="text-emerald-400 font-bold font-mono-nums">
                      {formatCurrency(settings.promotionSettings.promoPrice)}
                    </span>
                    .
                  </p>
                  <p className="text-xs text-slate-400 max-w-xl">
                    Válida somente para o primeiro corte do cliente (1x por número de telefone após confirmação/conclusão). Não acumulável com outros serviços ou promoções.
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                <button
                  type="button"
                  onClick={handleActivatePromo}
                  className="w-full lg:w-auto min-h-[54px] px-8 py-4 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-display text-lg font-bold tracking-wider shadow-[0_10px_28px_rgba(56,189,248,0.4)] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                >
                  QUERO APROVEITAR!
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SERVICES & PRICES SECTION */}
        <section
          id="servicos"
          className="py-14 sm:py-20 px-4 sm:px-6 max-w-6xl mx-auto"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400 mb-2">
                Tabela Oficial
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                SERVIÇOS E PREÇOS
              </h2>
            </div>
            <p className="text-sm text-slate-400 max-w-md">
              Selecione um ou mais serviços abaixo. O valor total é calculado automaticamente para o seu agendamento.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {servicesWithPrices.map((service) => {
              const isSelected = selectedServiceIds.includes(service.id);
              return (
                <div
                  key={service.id}
                  className={`group rounded-2xl p-6 border flex flex-col justify-between gap-6 transition-all duration-200 ${
                    isSelected
                      ? 'bg-[#0C1527] border-sky-400 shadow-[0_0_30px_rgba(37,99,235,0.28)]'
                      : 'bg-[#0B0F18] border-white/10 hover:border-blue-500/45'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <Icon3D type={service.iconKey} size="md" />
                      <div className="text-right">
                        {service.isStartingFrom && (
                          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            A partir de
                          </span>
                        )}
                        <span className="font-mono-nums text-2xl font-bold text-sky-400">
                          {formatCurrency(service.price)}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-display text-2xl font-bold text-white tracking-wide">
                        {service.name}
                      </h3>
                      <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
                        {service.description}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleService(service.id)}
                    className={`w-full min-h-[46px] px-4 py-3 rounded-xl font-semibold text-xs sm:text-sm tracking-wide inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-sky-400 text-[#06070A] shadow-[0_6px_18px_rgba(56,189,248,0.35)]'
                        : 'bg-[#121A2B] hover:bg-blue-600 text-white border border-blue-500/30'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        SERVIÇO SELECIONADO
                      </>
                    ) : (
                      'SELECIONAR SERVIÇO'
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Selection Summary Bar */}
          {selectedServicesList.length > 0 && (
            <div className="mt-8 rounded-2xl bg-[#0B1220] border border-sky-400/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                  Resumo Pré-Agendamento
                </span>
                <div className="text-sm sm:text-base font-medium text-white mt-1">
                  {selectedServicesList.map((s) => s.name).join(' + ')}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="text-left sm:text-right">
                  <span className="block text-xs text-slate-400">Total estimado</span>
                  <span className="font-mono-nums text-2xl font-bold text-sky-400">
                    {formatCurrency(summaryPricing.totalPrice)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={scrollToBooking}
                  className="min-h-[46px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  Escolher Data e Horário
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ONLINE SCHEDULING SYSTEM */}
        <BookingSection
          settings={settings}
          selectedServiceIds={selectedServiceIds}
          onToggleService={toggleService}
          promoIntent={promoIntent}
          onSetPromoIntent={setPromoIntent}
        />

        {/* IMPORTANT BOOKING RULES BANNER */}
        <section className="py-10 px-4 sm:px-6 max-w-6xl mx-auto">
          <div className="rounded-3xl bg-gradient-to-br from-[#0A1328] via-[#0B0F1A] to-[#1A1405] border border-amber-400/45 p-6 sm:p-10 shadow-[0_16px_44px_rgba(0,0,0,0.6)]">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-6 border-b border-white/10">
              <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
                  Aviso Importante
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
                  ⚠️ ATENÇÃO ÀS REGRAS DE ATENDIMENTO!
                </h2>
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-200 mt-6 mb-6">
              Trabalhamos com duas modalidades de atendimento:
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
              <div className="bg-[#060913]/85 border border-sky-400/35 rounded-2xl p-5 space-y-2">
                <h3 className="font-display text-xl font-bold text-sky-400 tracking-wide">
                  ATENDIMENTO AGENDADO:
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Você escolhe seu horário e tem prioridade conforme o agendamento.
                </p>
              </div>

              <div className="bg-[#060913]/85 border border-amber-400/35 rounded-2xl p-5 space-y-2">
                <h3 className="font-display text-xl font-bold text-amber-400 tracking-wide">
                  ATENDIMENTO PRESENCIAL:
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Por ordem de chegada, respeitando os horários dos clientes agendados.
                </p>
              </div>
            </div>

            <div className="bg-amber-400/10 border border-amber-400/35 rounded-2xl p-5 space-y-2.5">
              <h3 className="font-display text-xl font-bold text-amber-300 tracking-wide">
                TOLERÂNCIA DE ATRASO:
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed">
                Para garantir a organização e o respeito a todos os clientes, temos uma tolerância de{' '}
                <strong className="text-amber-300">5 minutos de atraso</strong> para horários agendados.
              </p>
              <p className="text-sm text-slate-200 leading-relaxed">
                Após esse período, o barbeiro poderá dar prioridade ao primeiro cliente presencial que estiver aguardando atendimento, sem agendamento.
              </p>
              <p className="text-sm font-semibold text-sky-300 pt-1">
                Respeite seu horário e valorize o tempo de todos! 🤝
              </p>
            </div>
          </div>
        </section>

        {/* LOCATION SECTION */}
        <section
          id="localizacao"
          className="py-14 sm:py-20 px-4 sm:px-6 max-w-6xl mx-auto"
        >
          <div className="bg-[#0B0F18] border border-blue-500/25 rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <Icon3D type="location" size="md" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400 mb-1">
                    Localização Oficial
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                    📍 ONDE ESTAMOS
                  </h2>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Venha viver a experiência American Pie Barber. Clique no botão abaixo para abrir a rota exata no Google Maps até a nossa cadeira.
                </p>
              </div>

              <a
                href={MAPS_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-h-[52px] px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-display text-base font-bold tracking-wider inline-flex items-center justify-center gap-2.5 shadow-[0_8px_24px_rgba(37,99,235,0.4)] transition-all"
              >
                <Navigation className="w-5 h-5" />
                COMO CHEGAR
                <ExternalLink className="w-4 h-4 opacity-80" />
              </a>
            </div>

            <div className="lg:col-span-7 min-h-[300px] sm:min-h-[360px] bg-[#070A11] relative border-t lg:border-t-0 lg:border-l border-white/10">
              <iframe
                title="Mapa American Pie Barber"
                src="https://maps.google.com/maps?q=American+Pie+Barber&t=&z=15&ie=UTF8&iwloc=&output=embed"
                className="w-full h-full min-h-[300px] sm:min-h-[360px] border-0 opacity-85"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <a
                href={MAPS_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute bottom-4 right-4 px-4 py-2.5 rounded-xl bg-[#06070A]/90 hover:bg-blue-600 border border-sky-400/40 text-white text-xs font-semibold inline-flex items-center gap-2 backdrop-blur-md shadow-lg transition-colors"
              >
                <MapPin className="w-4 h-4 text-sky-400" />
                Abrir pino exato no Google Maps
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="bg-[#040508] border-t border-blue-500/20 pt-12 pb-20 sm:pb-12 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col items-center text-center space-y-6">
          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wider text-white">
              AMERICAN PIE BARBER 🇺🇸
            </h2>
            <p className="text-sm sm:text-base font-medium text-sky-400">
              💈 SEU ESTILO MERECE RESPEITO. SEU VISUAL MERECE AMERICAN PIE!
            </p>
            <p className="text-sm text-slate-300 italic">
              &ldquo;Comece do nada, mas não pare por nada!&rdquo; 🔥
            </p>
          </div>

          {/* 3D Clickable Social & Location Icons */}
          <div className="flex items-center justify-center gap-5 pt-2">
            <a
              href={INSTAGRAM_LINK}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram American Pie Barber"
              className="group flex flex-col items-center gap-2"
            >
              <Icon3D type="instagram" size="md" />
              <span className="text-xs font-medium text-slate-400 group-hover:text-sky-400 transition-colors">
                Instagram
              </span>
            </a>

            <a
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp American Pie Barber"
              className="group flex flex-col items-center gap-2"
            >
              <Icon3D type="whatsapp" size="md" />
              <span className="text-xs font-medium text-slate-400 group-hover:text-emerald-400 transition-colors">
                WhatsApp
              </span>
            </a>

            <a
              href={MAPS_LINK}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Localização American Pie Barber"
              className="group flex flex-col items-center gap-2"
            >
              <Icon3D type="location" size="md" />
              <span className="text-xs font-medium text-slate-400 group-hover:text-sky-400 transition-colors">
                Localização
              </span>
            </a>
          </div>

          <div className="w-full max-w-2xl h-px bg-white/10" />

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} American Pie Barber</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={openAdminView}
              className="text-slate-400 hover:text-sky-400 underline underline-offset-4 cursor-pointer"
            >
              Área Administrativa
            </button>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Button (bottom-right) */}
      <a
        href={WHATSAPP_LINK}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar no WhatsApp"
        className="group fixed bottom-4 right-4 z-40 rounded-2xl transition-transform hover:scale-105 active:scale-95"
      >
        <Icon3D type="whatsapp" size="md" />
      </a>
    </div>
  );
}
