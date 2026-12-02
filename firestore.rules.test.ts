/**
 * Security rules test suite specification for American Pie Barber.
 * Validates the Dirty Dozen payloads against Firestore rules invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Appointment Listing',
    collection: 'appointments',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Public users cannot list appointment documents containing customer PII.'
  },
  {
    id: 2,
    name: 'Unauthenticated Appointment Read',
    collection: 'appointments',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Public users cannot read individual appointment documents.'
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Create',
    collection: 'appointments',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Extra undeclared fields like isVip=true are rejected by keys().hasOnly().'
  },
  {
    id: 4,
    name: 'Status Forgery on Public Create',
    collection: 'appointments',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Public create with status="confirmed" or "completed" is rejected.'
  },
  {
    id: 5,
    name: 'Timestamp Forgery on Create',
    collection: 'appointments',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Client-supplied timestamps differing from request.time are rejected.'
  },
  {
    id: 6,
    name: 'Orphan Appointment Without Slot Lock',
    collection: 'appointments',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Creating an appointment without an atomic slots/{slotId} write fails existsAfter check.'
  },
  {
    id: 7,
    name: 'Double-Booking Existing Slot',
    collection: 'slots',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Creating a slot lock when the slot already exists fails atomically.'
  },
  {
    id: 8,
    name: 'Booking Manually Blocked Slot',
    collection: 'slots',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Creating a slot lock when blockedSlots/{slotId} exists is rejected.'
  },
  {
    id: 9,
    name: 'Promo Abuse After Completed Cut',
    collection: 'appointments',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Applying promoApplied=true when customerLoyalty.hasCompletedCut is true fails.'
  },
  {
    id: 10,
    name: 'Self-Marking Completed Cut',
    collection: 'customerLoyalty',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Public users cannot change hasCompletedCut to true.'
  },
  {
    id: 11,
    name: 'Unverified Admin Email Spoof',
    collection: 'appointments',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Users with email_verified=false cannot access admin endpoints.'
  },
  {
    id: 12,
    name: 'Public Settings Tampering',
    collection: 'settings',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Non-admin users cannot alter businessHours, lunchBreak, or prices.'
  }
];
