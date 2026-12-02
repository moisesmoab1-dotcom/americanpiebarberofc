import type { Timestamp } from 'firebase/firestore';

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface ServiceItem {
  id: string;
  name: string;
  price: number;
  priceLabel?: string;
  isStartingFrom?: boolean;
  description: string;
  durationMinutes: number;
  iconKey: 'corte' | 'barba' | 'combo' | 'pigmentacao' | 'botox' | 'degrade';
}

export interface AppointmentRecord {
  appointmentId: string;
  customerName: string;
  customerPhone: string;
  phoneHash: string;
  services: string[];
  serviceIds: string[];
  totalPrice: number;
  promoApplied: boolean;
  appointmentDate: string; // YYYY-MM-DD
  appointmentTime: string; // HH:mm
  slotId: string; // YYYY-MM-DD_HH-mm
  status: AppointmentStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SlotLockRecord {
  slotId: string;
  date: string;
  time: string;
  appointmentId: string;
  createdAt: Timestamp | null;
}

export interface BlockedSlotRecord {
  slotId: string;
  date: string;
  time: string;
  reason: string;
  createdAt: Timestamp | null;
}

export interface CustomerLoyaltyRecord {
  phoneHash: string;
  hasCompletedCut: boolean;
  promoReserved: boolean;
  lastAppointmentId: string;
  lastBookingAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface BarbershopSettings {
  businessHours: {
    start: string;
    end: string;
    slotIntervalMinutes: number;
  };
  lunchBreak: {
    enabled: boolean;
    start: string;
    end: string;
  };
  workingDays: number[]; // 0 = Sun, 1 = Mon ... 6 = Sat
  servicePrices: Record<string, number>;
  promotionSettings: {
    enabled: boolean;
    serviceId: string;
    promoPrice: number;
    originalPrice: number;
    title: string;
  };
  updatedAt?: Timestamp | null;
}
