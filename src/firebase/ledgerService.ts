import {
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './config';
import { handleFirestoreError, OperationType } from './errors';
import {
  DEFAULT_PRICE_PER_LITER,
  type Customer,
  type JoinCodeDoc,
  type TransactionType,
} from '../types/ledger';

const DEVICE_TAG_KEY = 'dudher_khata_device_tag';

function getDeviceTag(): string {
  try {
    let tag = localStorage.getItem(DEVICE_TAG_KEY);
    if (!tag || !/^[A-Z0-9]{2,3}$/.test(tag)) {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const bytes = new Uint8Array(2);
      crypto.getRandomValues(bytes);
      tag =
        chars[bytes[0] % chars.length] + chars[bytes[1] % chars.length];
      localStorage.setItem(DEVICE_TAG_KEY, tag);
    }
    return tag;
  } catch {
    return 'D1';
  }
}

function generateTempOfflineCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let rand = '';
  for (let i = 0; i < 4; i++) {
    rand += chars[bytes[i] % chars.length];
  }
  return `T-${getDeviceTag()}${rand}`;
}

function generateSafeId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${raw}`;
}

function generate6DigitCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  const num = bytes[0] % 1000000;
  return String(num).padStart(6, '0');
}

function isOfflineTransactionError(error: unknown): boolean {
  if (!navigator.onLine) return true;
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('failed to get document because the client is offline')
  );
}

function getSafeUserDisplayName(user: User, customName?: string): string {
  const raw = (
    customName ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'খামারি'
  ).trim();
  return raw.slice(0, 80) || 'খামারি';
}

/**
 * Bootstraps a new household when a user creates their own ledger.
 * Sets user as 'admin' inside households/{householdId}/members/{uid}
 * and records householdId in users/{uid} atomically.
 */
export async function createHouseholdForUser(params: {
  user: User;
  householdName: string;
}): Promise<string> {
  const householdId = generateSafeId('hh');
  const cleanHouseholdName =
    params.householdName.trim().slice(0, 80) || 'আমার দুধের খাতা';
  const displayName = getSafeUserDisplayName(params.user);
  const email = (params.user.email || '').slice(0, 160);
  const photoUrl = (params.user.photoURL || '').slice(0, 500);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'households', householdId), {
      name: cleanHouseholdName,
      ownerUid: params.user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'households', householdId, 'members', params.user.uid),
      {
        uid: params.user.uid,
        name: displayName,
        email,
        photoUrl,
        role: 'admin',
        joinedWithCode: '',
        createdAt: serverTimestamp(),
      }
    );
    batch.set(doc(db, 'households', householdId, 'settings', 'pricing'), {
      pricePerLiter: DEFAULT_PRICE_PER_LITER,
      updatedByUid: params.user.uid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', params.user.uid), {
      uid: params.user.uid,
      householdId,
      email,
      displayName,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return householdId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `households/${householdId}`);
  }
}

/**
 * Joins an existing household using a 6-digit invite code stored in joinCodes/{code}.
 * Verified completely by Firestore security rules without Cloud Functions.
 */
export async function joinHouseholdWithCode(params: {
  user: User;
  code: string;
}): Promise<{ householdId: string; householdName: string }> {
  const cleanCode = params.code.trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new Error('৬ সংখ্যার সঠিক জয়েন কোড দিন।');
  }

  let joinSnap;
  try {
    joinSnap = await getDoc(doc(db, 'joinCodes', cleanCode));
  } catch (error) {
    if (isOfflineTransactionError(error)) {
      throw new Error('কোড দিয়ে যোগ দিতে ইন্টারনেট সংযোগ প্রয়োজন।');
    }
    handleFirestoreError(error, OperationType.GET, `joinCodes/${cleanCode}`);
  }

  if (!joinSnap.exists()) {
    throw new Error('এই জয়েন কোডটি সঠিক নয় অথবা অ্যাডমিন এটি বন্ধ করে দিয়েছেন।');
  }

  const joinData = joinSnap.data() as JoinCodeDoc;
  const householdId = joinData.householdId;
  const displayName = getSafeUserDisplayName(params.user);
  const email = (params.user.email || '').slice(0, 160);
  const photoUrl = (params.user.photoURL || '').slice(0, 500);

  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'households', householdId, 'members', params.user.uid),
      {
        uid: params.user.uid,
        name: displayName,
        email,
        photoUrl,
        role: 'member',
        joinedWithCode: cleanCode,
        createdAt: serverTimestamp(),
      }
    );
    batch.set(doc(db, 'users', params.user.uid), {
      uid: params.user.uid,
      householdId,
      email,
      displayName,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      householdId,
      householdName: joinData.householdName || 'দুধের খাতা',
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `households/${householdId}/members/${params.user.uid}`
    );
  }
}

/**
 * Clears the user's own users/{uid} pointer after being removed from a household
 * so they can join another household or create their own.
 */
export async function resetRemovedUserHousehold(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Generates or regenerates a unique 6-digit join code for the household (Admin only).
 * Deletes the old joinCodes/{oldCode} doc so old codes stop working immediately.
 */
export async function generateOrRegenerateJoinCode(params: {
  householdId: string;
  householdName: string;
  adminUid: string;
  oldCode: string;
}): Promise<string> {
  let newCode = generate6DigitCode();
  // Ensure new code does not collide with an existing active join code
  for (let attempt = 0; attempt < 5; attempt++) {
    if (newCode === params.oldCode) {
      newCode = generate6DigitCode();
      continue;
    }
    const existingSnap = await getDoc(doc(db, 'joinCodes', newCode));
    if (!existingSnap.exists()) break;
    newCode = generate6DigitCode();
  }

  try {
    const batch = writeBatch(db);
    if (params.oldCode && /^\d{6}$/.test(params.oldCode)) {
      batch.delete(doc(db, 'joinCodes', params.oldCode));
    }
    batch.set(doc(db, 'joinCodes', newCode), {
      code: newCode,
      householdId: params.householdId,
      householdName: params.householdName.slice(0, 80) || 'দুধের খাতা',
      createdByUid: params.adminUid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'households', params.householdId, 'settings', 'join'), {
      activeCode: newCode,
      updatedByUid: params.adminUid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return newCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `joinCodes/${newCode}`);
  }
}

/**
 * Disables the household's active join code (Admin only).
 */
export async function disableJoinCode(params: {
  householdId: string;
  adminUid: string;
  oldCode: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    if (params.oldCode && /^\d{6}$/.test(params.oldCode)) {
      batch.delete(doc(db, 'joinCodes', params.oldCode));
    }
    batch.set(doc(db, 'households', params.householdId, 'settings', 'join'), {
      activeCode: '',
      updatedByUid: params.adminUid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `households/${params.householdId}/settings/join`
    );
  }
}

/**
 * Creates a new customer inside households/{householdId}/customers with an auto-generated 4-digit code.
 */
export async function createCustomer(params: {
  householdId: string;
  name: string;
  phone: string;
  photoDataUrl: string;
  uid: string;
}): Promise<{ id: string; code: string; codeStatus: 'assigned' | 'pending' }> {
  const customerId = generateSafeId('cust');
  const cleanName = params.name.trim().slice(0, 80);
  const cleanPhone = params.phone.trim().slice(0, 20);
  const cleanPhoto = params.photoDataUrl.slice(0, 60000);

  const counterRef = doc(
    db,
    'households',
    params.householdId,
    'counters',
    'customers'
  );
  const customerRef = doc(
    db,
    'households',
    params.householdId,
    'customers',
    customerId
  );

  if (navigator.onLine) {
    try {
      const assignedCode = await runTransaction(db, async (tx) => {
        const counterSnap = await tx.get(counterRef);
        const currentSeq = counterSnap.exists()
          ? Number(counterSnap.data().nextSeq ?? 0)
          : 0;
        const nextSeq = currentSeq + 1;
        const formatted = String(nextSeq).padStart(4, '0');

        if (counterSnap.exists()) {
          tx.update(counterRef, {
            nextSeq,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(counterRef, {
            nextSeq: 1,
            updatedAt: serverTimestamp(),
          });
        }

        tx.set(customerRef, {
          code: formatted,
          codeStatus: 'assigned',
          name: cleanName,
          phone: cleanPhone,
          photoDataUrl: cleanPhoto,
          createdByUid: params.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        return formatted;
      });

      return { id: customerId, code: assignedCode, codeStatus: 'assigned' };
    } catch (error) {
      if (!isOfflineTransactionError(error)) {
        handleFirestoreError(
          error,
          OperationType.CREATE,
          `households/${params.householdId}/customers/${customerId}`
        );
      }
    }
  }

  const tempCode = generateTempOfflineCode();
  try {
    await setDoc(customerRef, {
      code: tempCode,
      codeStatus: 'pending',
      name: cleanName,
      phone: cleanPhone,
      photoDataUrl: cleanPhoto,
      createdByUid: params.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: customerId, code: tempCode, codeStatus: 'pending' };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `households/${params.householdId}/customers/${customerId}`
    );
  }
}

export async function reconcilePendingCustomerCode(
  householdId: string,
  customerId: string
): Promise<string | null> {
  if (!navigator.onLine) return null;
  const counterRef = doc(
    db,
    'households',
    householdId,
    'counters',
    'customers'
  );
  const customerRef = doc(
    db,
    'households',
    householdId,
    'customers',
    customerId
  );

  try {
    return await runTransaction(db, async (tx) => {
      const custSnap = await tx.get(customerRef);
      if (!custSnap.exists()) return null;
      const custData = custSnap.data();
      if (custData.codeStatus !== 'pending') {
        return String(custData.code);
      }

      const counterSnap = await tx.get(counterRef);
      const currentSeq = counterSnap.exists()
        ? Number(counterSnap.data().nextSeq ?? 0)
        : 0;
      const nextSeq = currentSeq + 1;
      const formatted = String(nextSeq).padStart(4, '0');

      if (counterSnap.exists()) {
        tx.update(counterRef, {
          nextSeq,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(counterRef, {
          nextSeq: 1,
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(customerRef, {
        code: formatted,
        codeStatus: 'assigned',
        updatedAt: serverTimestamp(),
      });

      return formatted;
    });
  } catch (error) {
    if (isOfflineTransactionError(error)) {
      return null;
    }
    console.warn('Reconcile pending customer code skipped:', error);
    return null;
  }
}

export async function updateCustomerProfile(
  householdId: string,
  customerId: string,
  updates: { name: string; phone: string; photoDataUrl: string }
): Promise<void> {
  const path = `households/${householdId}/customers/${customerId}`;
  try {
    await updateDoc(doc(db, 'households', householdId, 'customers', customerId), {
      name: updates.name.trim().slice(0, 80),
      phone: updates.phone.trim().slice(0, 20),
      photoDataUrl: updates.photoDataUrl.slice(0, 60000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomerAndTransactions(
  householdId: string,
  customerId: string,
  transactionIds: string[]
): Promise<void> {
  try {
    const chunkSize = 400;
    for (let i = 0; i < transactionIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = transactionIds.slice(i, i + chunkSize);
      for (const txId of slice) {
        batch.delete(
          doc(db, 'households', householdId, 'transactions', txId)
        );
      }
      if (i + chunkSize >= transactionIds.length) {
        batch.delete(
          doc(db, 'households', householdId, 'customers', customerId)
        );
      }
      await batch.commit();
    }
    if (transactionIds.length === 0) {
      await deleteDoc(
        doc(db, 'households', householdId, 'customers', customerId)
      );
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `households/${householdId}/customers/${customerId}`
    );
  }
}

export async function createLedgerTransaction(params: {
  householdId: string;
  customer: Customer;
  type: TransactionType;
  date: string;
  liters: number;
  pricePerLiter: number;
  amount: number;
  note: string;
  uid: string;
  soldByName: string;
}): Promise<string> {
  const txId = generateSafeId('tx');
  const path = `households/${params.householdId}/transactions/${txId}`;
  const isSale = params.type === 'sale';
  const roundedAmount = Math.round(params.amount * 100) / 100;
  const roundedLiters = isSale ? Math.round(params.liters * 1000) / 1000 : 0;
  const lockedPrice = isSale ? Math.round(params.pricePerLiter * 100) / 100 : 0;

  try {
    await setDoc(
      doc(db, 'households', params.householdId, 'transactions', txId),
      {
        customerId: params.customer.id,
        customerName: params.customer.name.slice(0, 80),
        customerCode: params.customer.code.slice(0, 24),
        type: params.type,
        date: params.date,
        liters: roundedLiters,
        pricePerLiter: lockedPrice,
        amount: roundedAmount,
        note: params.note.trim().slice(0, 120),
        soldByUid: params.uid,
        soldByName: params.soldByName.trim().slice(0, 80),
        createdAt: serverTimestamp(),
      }
    );
    return txId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteLedgerTransaction(
  householdId: string,
  txId: string
): Promise<void> {
  const path = `households/${householdId}/transactions/${txId}`;
  try {
    await deleteDoc(
      doc(db, 'households', householdId, 'transactions', txId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMilkPrice(
  householdId: string,
  pricePerLiter: number,
  adminUid: string,
  existsAlready: boolean
): Promise<void> {
  const path = `households/${householdId}/settings/pricing`;
  const cleanPrice = Math.round(pricePerLiter * 100) / 100;
  try {
    const ref = doc(db, 'households', householdId, 'settings', 'pricing');
    if (existsAlready) {
      await updateDoc(ref, {
        pricePerLiter: cleanPrice,
        updatedByUid: adminUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        pricePerLiter: cleanPrice,
        updatedByUid: adminUid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeHouseholdMember(
  householdId: string,
  memberUid: string
): Promise<void> {
  const path = `households/${householdId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'members', memberUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
