/**
 * Security Rules Test Suite Specification (Phase 0 TDD)
 * Targets the "Dirty Dozen" adversarial payloads against firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  actorUid: string | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated list on household customers',
    actorUid: null,
    operation: 'list',
    path: 'households/hh_1/customers',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Signed-in user attempts to list joinCodes to guess codes',
    actorUid: 'uid_stranger',
    operation: 'list',
    path: 'joinCodes',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'User joins household with nonexistent 6-digit code',
    actorUid: 'uid_stranger',
    operation: 'create',
    path: 'households/hh_1/members/uid_stranger',
    payload: {
      uid: 'uid_stranger',
      name: 'অজানা',
      email: 'a@b.com',
      photoUrl: '',
      role: 'member',
      joinedWithCode: '000000',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'User reuses joinCode from hh_1 to join hh_2',
    actorUid: 'uid_stranger',
    operation: 'create',
    path: 'households/hh_2/members/uid_stranger',
    payload: {
      uid: 'uid_stranger',
      name: 'অজানা',
      email: 'a@b.com',
      photoUrl: '',
      role: 'member',
      joinedWithCode: '482915',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'User sets role=admin while joining with a valid joinCode',
    actorUid: 'uid_stranger',
    operation: 'create',
    path: 'households/hh_1/members/uid_stranger',
    payload: {
      uid: 'uid_stranger',
      name: 'অজানা',
      email: 'a@b.com',
      photoUrl: '',
      role: 'admin',
      joinedWithCode: '482915',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Non-admin member attempts to change milk price',
    actorUid: 'uid_member',
    operation: 'update',
    path: 'households/hh_1/settings/pricing',
    payload: { pricePerLiter: 10 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Non-admin member attempts to delete a customer',
    actorUid: 'uid_member',
    operation: 'delete',
    path: 'households/hh_1/customers/cust_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Non-admin member attempts to remove another member',
    actorUid: 'uid_member',
    operation: 'delete',
    path: 'households/hh_1/members/uid_other',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Non-admin member attempts to create a join code',
    actorUid: 'uid_member',
    operation: 'create',
    path: 'joinCodes/999999',
    payload: {
      code: '999999',
      householdId: 'hh_1',
      householdName: 'খাতা',
      createdByUid: 'uid_member',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Removed member tries to read customers',
    actorUid: 'uid_removed',
    operation: 'list',
    path: 'households/hh_1/customers',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Identity spoofing soldByUid on transaction',
    actorUid: 'uid_member',
    operation: 'create',
    path: 'households/hh_1/transactions/tx_spoof',
    payload: {
      customerId: 'cust_1',
      customerName: 'করিম',
      customerCode: '0001',
      type: 'sale',
      date: '2026-12-12',
      liters: 2,
      pricePerLiter: 80,
      amount: 160,
      note: '',
      soldByUid: 'uid_admin',
      soldByName: 'অ্যাডমিন',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Shadow field injection on customer creation',
    actorUid: 'uid_admin',
    operation: 'create',
    path: 'households/hh_1/customers/cust_shadow',
    payload: {
      code: '0002',
      codeStatus: 'assigned',
      name: 'করিম',
      phone: '',
      photoDataUrl: '',
      createdByUid: 'uid_admin',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
];
