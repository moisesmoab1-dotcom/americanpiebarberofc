import { WHATSAPP_LINK } from '../constants';
import type { BarbershopSettings, ServiceItem } from '../types';

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '').slice(0, 11);
}

export function formatPhoneMask(raw: string): string {
  const digits = normalizePhone(raw);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export async function hashPhone(normalizedDigits: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`apb_v1_${normalizedDigits}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDateBR(dateStr: string): string {
  if (!dateStr || !dateStr.includes('-')) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function formatWeekdayBR(dateStr: string): string {
  const date = parseDateKey(dateStr);
  return date.toLocaleDateString('pt-BR', { weekday: 'long' });
}

export function toSlotId(dateStr: string, timeStr: string): string {
  return `${dateStr}_${timeStr.replace(':', '-')}`;
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function generateTimeSlots(
  settings: BarbershopSettings,
  dateStr: string
): { time: string; isLunchBreak: boolean; isPast: boolean }[] {
  const startMin = timeToMinutes(settings.businessHours.start || '08:00');
  const endMin = timeToMinutes(settings.businessHours.end || '19:00');
  const interval = settings.businessHours.slotIntervalMinutes || 30;

  const lunchEnabled = Boolean(
    settings.lunchBreak.enabled &&
      settings.lunchBreak.start &&
      settings.lunchBreak.end
  );
  const lunchStartMin = lunchEnabled ? timeToMinutes(settings.lunchBreak.start) : -1;
  const lunchEndMin = lunchEnabled ? timeToMinutes(settings.lunchBreak.end) : -1;

  const now = new Date();
  const todayKey = toDateKey(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const slots: { time: string; isLunchBreak: boolean; isPast: boolean }[] = [];

  for (let m = startMin; m + interval <= endMin; m += interval) {
    const time = minutesToTime(m);
    const isLunchBreak = lunchEnabled && m >= lunchStartMin && m < lunchEndMin;
    const isPast = dateStr < todayKey || (dateStr === todayKey && m <= currentMinutes + 5);
    slots.push({ time, isLunchBreak, isPast });
  }

  return slots;
}

export function calculateServicesTotal(
  selectedServices: ServiceItem[],
  servicePrices: Record<string, number>,
  promoActiveAndEligible: boolean,
  promoSettings: BarbershopSettings['promotionSettings']
): { totalPrice: number; promoApplied: boolean; discountAmount: number } {
  let rawTotal = 0;
  let promoApplied = false;
  let discountAmount = 0;

  // Promo applies ONLY to the first single cut ('corte') and never stacks with other promos
  const hasPromoService = selectedServices.some(
    (s) => s.id === promoSettings.serviceId
  );

  for (const service of selectedServices) {
    const basePrice = servicePrices[service.id] ?? service.price;
    if (
      promoActiveAndEligible &&
      promoSettings.enabled &&
      !promoApplied &&
      hasPromoService &&
      service.id === promoSettings.serviceId &&
      selectedServices.length === 1
    ) {
      const promoPrice = promoSettings.promoPrice;
      rawTotal += promoPrice;
      discountAmount = Math.max(0, basePrice - promoPrice);
      promoApplied = true;
    } else {
      rawTotal += basePrice;
    }
  }

  return {
    totalPrice: rawTotal,
    promoApplied,
    discountAmount,
  };
}

export function generateAppointmentId(): string {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const array = new Uint8Array(5);
  crypto.getRandomValues(array);
  const suffix = Array.from(array, (n) => chars[n % chars.length]).join('');
  return `APB-${datePart}-${suffix}`;
}

export function buildWhatsAppMessage(params: {
  customerName: string;
  servicesLabel: string;
  appointmentDate: string;
  appointmentTime: string;
  totalPrice: number;
}): string {
  return [
    `Olá! Tudo bem? Sou ${params.customerName}.`,
    '',
    'Acabei de realizar um agendamento na American Pie Barber!',
    '',
    `✂️ Serviço: ${params.servicesLabel}`,
    `📅 Data: ${formatDateBR(params.appointmentDate)}`,
    `⏰ Horário: ${params.appointmentTime}`,
    `💰 Valor: ${formatCurrency(params.totalPrice)}`,
    '',
    'Gostaria de confirmar meu atendimento.',
  ].join('\n');
}

export function buildWhatsAppBookingUrl(params: {
  customerName: string;
  servicesLabel: string;
  appointmentDate: string;
  appointmentTime: string;
  totalPrice: number;
}): string {
  const message = buildWhatsAppMessage(params);
  return `${WHATSAPP_LINK}?text=${encodeURIComponent(message)}`;
}
