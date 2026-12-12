import type { Timestamp } from 'firebase/firestore';

export const DEFAULT_PRICE_PER_LITER = 80;

export type MemberRole = 'admin' | 'member';

export interface UserProfile {
  uid: string;
  householdId: string;
  email: string;
  displayName: string;
  updatedAt?: Timestamp | null;
}

export interface Household {
  id: string;
  name: string;
  ownerUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Member {
  uid: string;
  name: string;
  email: string;
  photoUrl: string;
  role: MemberRole;
  joinedWithCode: string;
  createdAt?: Timestamp | null;
}

export interface AppSettings {
  pricePerLiter: number;
  updatedByUid: string;
  updatedAt?: Timestamp | null;
}

export interface JoinCodeSetting {
  activeCode: string;
  updatedByUid: string;
  updatedAt?: Timestamp | null;
}

export interface JoinCodeDoc {
  code: string;
  householdId: string;
  householdName: string;
  createdByUid: string;
  createdAt?: Timestamp | null;
}

export type CodeStatus = 'assigned' | 'pending';

export interface Customer {
  id: string;
  code: string; // '0001' or 'T-XXXXXX' when offline
  codeStatus: CodeStatus;
  name: string;
  phone: string;
  photoDataUrl: string;
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type TransactionType = 'sale' | 'payment';

export interface LedgerTransaction {
  id: string;
  customerId: string;
  customerName: string;
  customerCode: string;
  type: TransactionType;
  date: string; // YYYY-MM-DD
  liters: number;
  pricePerLiter: number;
  amount: number;
  note: string;
  soldByUid: string;
  soldByName: string;
  createdAt?: Timestamp | null;
  hasPendingWrites?: boolean;
}

export interface CustomerSummary extends Customer {
  totalSales: number;
  totalPayments: number;
  totalLiters: number;
  due: number;
  lastDate: string | null;
}
