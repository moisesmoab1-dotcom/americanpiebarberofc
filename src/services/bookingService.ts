import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { DEFAULT_SETTINGS } from '../constants';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AppointmentRecord,
  BarbershopSettings,
  BlockedSlotRecord,
  CustomerLoyaltyRecord,
  SlotLockRecord,
} from '../types';
import {
  generateAppointmentId,
  hashPhone,
  normalizePhone,
  toSlotId,
} from '../utils/bookingUtils';

export function subscribeToSettings(
  onData: (settings: BarbershopSettings) => void
): Unsubscribe {
  const settingsRef = doc(db, 'settings', 'barbershop');
  return onSnapshot(
    settingsRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<BarbershopSettings>;
        onData({
          businessHours: data.businessHours ?? DEFAULT_SETTINGS.businessHours,
          lunchBreak: data.lunchBreak ?? DEFAULT_SETTINGS.lunchBreak,
          workingDays: data.workingDays ?? DEFAULT_SETTINGS.workingDays,
          servicePrices: {
            ...DEFAULT_SETTINGS.servicePrices,
            ...(data.servicePrices ?? {}),
          },
          promotionSettings: {
            ...DEFAULT_SETTINGS.promotionSettings,
            ...(data.promotionSettings ?? {}),
          },
          updatedAt: data.updatedAt ?? null,
        });
      } else {
        onData(DEFAULT_SETTINGS);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/barbershop');
    }
  );
}

export function subscribeToDayAvailability(
  dateStr: string,
  onBookedSlots: (slots: SlotLockRecord[]) => void,
  onBlockedSlots: (blocked: BlockedSlotRecord[]) => void
): Unsubscribe {
  const slotsQuery = query(collection(db, 'slots'), where('date', '==', dateStr));
  const blockedQuery = query(
    collection(db, 'blockedSlots'),
    where('date', '==', dateStr)
  );

  const unsubSlots = onSnapshot(
    slotsQuery,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as SlotLockRecord);
      onBookedSlots(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `slots?date=${dateStr}`);
    }
  );

  const unsubBlocked = onSnapshot(
    blockedQuery,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as BlockedSlotRecord);
      onBlockedSlots(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `blockedSlots?date=${dateStr}`);
    }
  );

  return () => {
    unsubSlots();
    unsubBlocked();
  };
}

export async function checkPhonePromoEligibility(phoneInput: string): Promise<{
  eligible: boolean;
  reason?: string;
}> {
  const digits = normalizePhone(phoneInput);
  if (digits.length < 10) {
    return { eligible: true };
  }

  const phoneHash = await hashPhone(digits);
  const loyaltyRef = doc(db, 'customerLoyalty', phoneHash);

  try {
    const snap = await getDoc(loyaltyRef);
    if (!snap.exists()) {
      return { eligible: true };
    }
    const data = snap.data() as CustomerLoyaltyRecord;
    if (data.hasCompletedCut) {
      return {
        eligible: false,
        reason:
          'Este telefone já concluiu um corte anterior. Promoção válida apenas para o primeiro corte.',
      };
    }
    if (data.promoReserved) {
      return {
        eligible: false,
        reason:
          'Já existe um agendamento ativo utilizando a promoção de primeiro corte para este telefone.',
      };
    }
    return { eligible: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `customerLoyalty/${phoneHash}`);
  }
}

export interface BookingInput {
  customerName: string;
  customerPhone: string;
  services: string[];
  serviceIds: string[];
  totalPrice: number;
  promoApplied: boolean;
  appointmentDate: string;
  appointmentTime: string;
}

export async function createBookingTransaction(
  input: BookingInput
): Promise<AppointmentRecord> {
  const digits = normalizePhone(input.customerPhone);
  const phoneHash = await hashPhone(digits);
  const slotId = toSlotId(input.appointmentDate, input.appointmentTime);
  const appointmentId = generateAppointmentId();

  const slotRef = doc(db, 'slots', slotId);
  const blockedRef = doc(db, 'blockedSlots', slotId);
  const appointmentRef = doc(db, 'appointments', appointmentId);
  const loyaltyRef = doc(db, 'customerLoyalty', phoneHash);

  try {
    await runTransaction(db, async (tx) => {
      const [slotSnap, blockedSnap, loyaltySnap] = await Promise.all([
        tx.get(slotRef),
        tx.get(blockedRef),
        tx.get(loyaltyRef),
      ]);

      if (slotSnap.exists()) {
        throw new Error('SLOT_TAKEN');
      }

      if (blockedSnap.exists()) {
        throw new Error('SLOT_BLOCKED');
      }

      const existingLoyalty = loyaltySnap.exists()
        ? (loyaltySnap.data() as CustomerLoyaltyRecord)
        : null;

      if (existingLoyalty?.lastBookingAt) {
        const lastMs = existingLoyalty.lastBookingAt.toMillis();
        if (Date.now() - lastMs < 32000) {
          throw new Error('COOLDOWN_ACTIVE');
        }
      }

      if (
        input.promoApplied &&
        existingLoyalty &&
        (existingLoyalty.hasCompletedCut || existingLoyalty.promoReserved)
      ) {
        throw new Error('PROMO_ALREADY_USED');
      }

      const nowTs = serverTimestamp();

      tx.set(appointmentRef, {
        appointmentId,
        customerName: input.customerName.trim().slice(0, 80),
        customerPhone: input.customerPhone.trim().slice(0, 22),
        phoneHash,
        services: input.services.slice(0, 6),
        serviceIds: input.serviceIds.slice(0, 6),
        totalPrice: Number(input.totalPrice),
        promoApplied: Boolean(input.promoApplied),
        appointmentDate: input.appointmentDate,
        appointmentTime: input.appointmentTime,
        slotId,
        status: 'pending',
        createdAt: nowTs,
        updatedAt: nowTs,
      });

      tx.set(slotRef, {
        slotId,
        date: input.appointmentDate,
        time: input.appointmentTime,
        appointmentId,
        createdAt: nowTs,
      });

      if (!existingLoyalty) {
        tx.set(loyaltyRef, {
          phoneHash,
          hasCompletedCut: false,
          promoReserved: Boolean(input.promoApplied),
          lastAppointmentId: appointmentId,
          lastBookingAt: nowTs,
          updatedAt: nowTs,
        });
      } else {
        tx.update(loyaltyRef, {
          promoReserved: existingLoyalty.promoReserved || Boolean(input.promoApplied),
          lastAppointmentId: appointmentId,
          lastBookingAt: nowTs,
          updatedAt: nowTs,
        });
      }
    });

    return {
      appointmentId,
      customerName: input.customerName.trim(),
      customerPhone: input.customerPhone.trim(),
      phoneHash,
      services: input.services,
      serviceIds: input.serviceIds,
      totalPrice: input.totalPrice,
      promoApplied: input.promoApplied,
      appointmentDate: input.appointmentDate,
      appointmentTime: input.appointmentTime,
      slotId,
      status: 'pending',
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      ['SLOT_TAKEN', 'SLOT_BLOCKED', 'COOLDOWN_ACTIVE', 'PROMO_ALREADY_USED'].includes(
        error.message
      )
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `appointments/${appointmentId}`);
  }
}

// ==========================================
// ADMIN REAL-TIME SUBSCRIPTIONS & ACTIONS
// ==========================================

export function subscribeToAdminAppointments(
  onData: (appointments: AppointmentRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'appointments'),
    orderBy('appointmentDate', 'asc'),
    orderBy('appointmentTime', 'asc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as AppointmentRecord);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'appointments');
    }
  );
}

export function subscribeToAllBlockedSlots(
  onData: (blocked: BlockedSlotRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'blockedSlots'), orderBy('date', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as BlockedSlotRecord);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'blockedSlots');
    }
  );
}

export async function adminConfirmAppointment(appointmentId: string): Promise<void> {
  const ref = doc(db, 'appointments', appointmentId);
  try {
    const batch = writeBatch(db);
    batch.update(ref, {
      status: 'confirmed',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointmentId}`);
  }
}

export async function adminCompleteAppointment(
  appointment: AppointmentRecord
): Promise<void> {
  const apptRef = doc(db, 'appointments', appointment.appointmentId);
  const loyaltyRef = doc(db, 'customerLoyalty', appointment.phoneHash);

  try {
    await runTransaction(db, async (tx) => {
      const loyaltySnap = await tx.get(loyaltyRef);
      tx.update(apptRef, {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });

      const includesHaircut = appointment.serviceIds.some(
        (id) => id === 'corte' || id === 'corte-barba' || id === 'corte-degrade'
      );

      if (loyaltySnap.exists() && (includesHaircut || appointment.promoApplied)) {
        tx.update(loyaltyRef, {
          hasCompletedCut: true,
          promoReserved: false,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `appointments/${appointment.appointmentId}`
    );
  }
}

export async function adminCancelAppointment(
  appointment: AppointmentRecord
): Promise<void> {
  const apptRef = doc(db, 'appointments', appointment.appointmentId);
  const slotRef = doc(db, 'slots', appointment.slotId);
  const loyaltyRef = doc(db, 'customerLoyalty', appointment.phoneHash);

  try {
    await runTransaction(db, async (tx) => {
      const [slotSnap, loyaltySnap] = await Promise.all([
        tx.get(slotRef),
        tx.get(loyaltyRef),
      ]);

      tx.update(apptRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });

      // Release slot lock so another customer can book immediately
      if (
        slotSnap.exists() &&
        (slotSnap.data() as SlotLockRecord).appointmentId === appointment.appointmentId
      ) {
        tx.delete(slotRef);
      }

      // Release promo reservation if cut was not already completed
      if (appointment.promoApplied && loyaltySnap.exists()) {
        const loyalty = loyaltySnap.data() as CustomerLoyaltyRecord;
        if (!loyalty.hasCompletedCut && loyalty.promoReserved) {
          tx.update(loyaltyRef, {
            promoReserved: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `appointments/${appointment.appointmentId}`
    );
  }
}

export async function adminBlockSlot(
  date: string,
  time: string,
  reason: string
): Promise<void> {
  const slotId = toSlotId(date, time);
  const ref = doc(db, 'blockedSlots', slotId);
  try {
    await setDoc(ref, {
      slotId,
      date,
      time,
      reason: reason.trim().slice(0, 120) || 'Horário bloqueado pelo administrador',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `blockedSlots/${slotId}`);
  }
}

export async function adminUnblockSlot(slotId: string): Promise<void> {
  const ref = doc(db, 'blockedSlots', slotId);
  try {
    const batch = writeBatch(db);
    batch.delete(ref);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `blockedSlots/${slotId}`);
  }
}

export async function adminSaveSettings(
  settings: BarbershopSettings
): Promise<void> {
  const ref = doc(db, 'settings', 'barbershop');
  try {
    await setDoc(ref, {
      businessHours: settings.businessHours,
      lunchBreak: settings.lunchBreak,
      workingDays: settings.workingDays,
      servicePrices: settings.servicePrices,
      promotionSettings: settings.promotionSettings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/barbershop');
  }
}
