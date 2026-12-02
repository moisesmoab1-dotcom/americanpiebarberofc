# Security Specification — American Pie Barber

## 1. Data Invariants
1. **Atomic Slot Exclusivity**: An `appointments/{appointmentId}` document cannot be created by a client unless a corresponding `slots/{slotId}` document (where `slotId = YYYY-MM-DD_HH-mm`) is created in the same atomic transaction, and `blockedSlots/{slotId}` does not exist.
2. **PII Isolation**: Customer names and phone numbers reside strictly inside `appointments/{appointmentId}`. Public users have ZERO `get` or `list` permissions on `appointments`. Only verified administrators can read, update, or cancel appointments.
3. **Privacy-Safe First-Cut Promo**: `customerLoyalty/{phoneHash}` stores only a 64-char SHA-256 hex digest of normalized phone digits plus boolean flags (`hasCompletedCut`, `promoReserved`) and timestamps. Public `list` is forbidden; only exact `get` by hash is allowed, and `hasCompletedCut` can only be set to `true` by an administrator.
4. **Anti-Spam Rate Limiting**: Public bookings with the same `phoneHash` enforce a 30-second cooldown (`request.time >= existing().lastBookingAt + duration.value(30, 's')`) and require `createdAt == request.time` and `updatedAt == request.time`.
5. **Admin Authentication Integrity**: Admin checks require `request.auth != null && request.auth.token.email_verified == true` alongside verified admin email or `admins/{uid}` record.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Appointment Listing**: `getDocs(collection(db, 'appointments'))` -> `PERMISSION_DENIED`
2. **Unauthenticated Appointment Read**: `getDoc(doc(db, 'appointments', 'APB-123456'))` -> `PERMISSION_DENIED`
3. **Shadow Field Injection on Appointment Create**: `customerName` + extra field `isVip: true` -> `PERMISSION_DENIED`
4. **Status Forgery on Public Create**: Creating appointment with `status: 'confirmed'` or `status: 'completed'` -> `PERMISSION_DENIED`
5. **Timestamp Forgery on Create**: Creating appointment with client-spoofed `createdAt` (`!== request.time`) -> `PERMISSION_DENIED`
6. **Orphan Appointment Without Atomic Slot Lock**: Creating `appointments/{id}` without creating `slots/{slotId}` in the same transaction -> `PERMISSION_DENIED`
7. **Double-Booking Existing Slot**: Creating `slots/{slotId}` when `slots/{slotId}` already exists -> `PERMISSION_DENIED`
8. **Booking a Manually Blocked Slot**: Creating `slots/{slotId}` when `blockedSlots/{slotId}` exists -> `PERMISSION_DENIED`
9. **Promo Abuse After Completed Cut**: Creating appointment with `promoApplied: true` when `customerLoyalty/{phoneHash}.hasCompletedCut == true` -> `PERMISSION_DENIED`
10. **Self-Marking Completed Cut**: Public user setting `customerLoyalty/{phoneHash}.hasCompletedCut = true` -> `PERMISSION_DENIED`
11. **Unverified Admin Email Spoof**: Signed-in user with `email_verified: false` reading `appointments` -> `PERMISSION_DENIED`
12. **Public Settings Tampering**: Unauthenticated user updating `settings/barbershop` prices or hours -> `PERMISSION_DENIED`
