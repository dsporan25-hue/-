import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { BarChart3, BookOpen, Settings } from 'lucide-react';
import { auth, db } from './firebase/config';
import { handleFirestoreError, OperationType } from './firebase/errors';
import {
  createCustomer,
  createLedgerTransaction,
  deleteCustomerAndTransactions,
  deleteLedgerTransaction,
  disableJoinCode,
  generateOrRegenerateJoinCode,
  reconcilePendingCustomerCode,
  removeHouseholdMember,
  saveMilkPrice,
  updateCustomerProfile,
} from './firebase/ledgerService';
import { AuthScreen } from './components/AuthScreen';
import { ConnectionBanner } from './components/ConnectionBanner';
import { CustomerDetailView } from './components/CustomerDetailView';
import { CustomerFormModal } from './components/CustomerFormModal';
import { CustomerListView } from './components/CustomerListView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import {
  DEFAULT_PRICE_PER_LITER,
  type Customer,
  type CustomerSummary,
  type Household,
  type JoinCodeSetting,
  type LedgerTransaction,
  type Member,
  type TransactionType,
  type UserProfile,
} from './types/ledger';

type AppTab = 'ledger' | 'reports' | 'settings';

function LedgerShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [loadingUserDoc, setLoadingUserDoc] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [myMembership, setMyMembership] = useState<Member | null>(null);
  const [membershipChecked, setMembershipChecked] = useState(false);
  const [isRemoved, setIsRemoved] = useState(false);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [customersPendingWrites, setCustomersPendingWrites] = useState(false);
  const [txPendingWrites, setTxPendingWrites] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('ledger');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null
  );
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [householdName, setHouseholdName] = useState('দুধের খাতা');
  const [pricePerLiter, setPricePerLiter] = useState<number>(
    DEFAULT_PRICE_PER_LITER
  );
  const [hasPriceDoc, setHasPriceDoc] = useState(false);
  const [activeJoinCode, setActiveJoinCode] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<LedgerTransaction[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const reconcilingIdsRef = useRef<Set<string>>(new Set());

  // Online/offline listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setUserProfile(null);
        setMyMembership(null);
        setMembershipChecked(false);
        setIsRemoved(false);
        setLoadingUserDoc(false);
      } else {
        setLoadingUserDoc(true);
      }
    });
    return unsubscribe;
  }, []);

  // Listen to users/{uid} to know the user's householdId
  useEffect(() => {
    if (!authReady || !user) return;

    const path = `users/${user.uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        } else {
          setUserProfile(null);
          setMyMembership(null);
          setMembershipChecked(true);
          setIsRemoved(false);
        }
        setLoadingUserDoc(false);
      },
      (err) => {
        setLoadingUserDoc(false);
        handleFirestoreError(err, OperationType.GET, path);
      }
    );
    return unsubscribe;
  }, [authReady, user]);

  const householdId = userProfile?.householdId ?? null;

  // Listen to households/{householdId}/members/{uid} to detect approval or instant removal
  useEffect(() => {
    if (!authReady || !user || !householdId) {
      setMyMembership(null);
      setIsRemoved(false);
      return;
    }

    setMembershipChecked(false);
    const unsub = onSnapshot(
      doc(db, 'households', householdId, 'members', user.uid),
      (snap) => {
        if (snap.exists()) {
          setMyMembership(snap.data() as Member);
          setIsRemoved(false);
        } else {
          setMyMembership(null);
          setIsRemoved(true);
        }
        setMembershipChecked(true);
      },
      (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
          setMyMembership(null);
          setIsRemoved(true);
          setMembershipChecked(true);
          return;
        }
        handleFirestoreError(
          err,
          OperationType.GET,
          `households/${householdId}/members/${user.uid}`
        );
      }
    );
    return unsub;
  }, [authReady, user, householdId]);

  const isApprovedMember = Boolean(
    user && householdId && myMembership && !isRemoved
  );
  const isAdmin = myMembership?.role === 'admin';

  // Subscribe to household collections once membership is confirmed
  useEffect(() => {
    if (!authReady || !isApprovedMember || !user || !householdId) {
      setCustomers([]);
      setTransactions([]);
      setMembers([]);
      setActiveJoinCode('');
      return;
    }

    setLoadingData(true);

    const handleSubError = (err: unknown, path: string, op: OperationType) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        // Member was just removed by admin; auth/membership gate handles instant lockout
        return;
      }
      handleFirestoreError(err, op, path);
    };

    const unsubHousehold = onSnapshot(
      doc(db, 'households', householdId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Household;
          if (data.name) setHouseholdName(data.name);
        }
      },
      (err) =>
        handleSubError(err, `households/${householdId}`, OperationType.GET)
    );

    const unsubPricing = onSnapshot(
      doc(db, 'households', householdId, 'settings', 'pricing'),
      (snap) => {
        if (snap.exists()) {
          const val = Number(snap.data().pricePerLiter);
          if (Number.isFinite(val) && val > 0) setPricePerLiter(val);
          setHasPriceDoc(true);
        } else {
          setPricePerLiter(DEFAULT_PRICE_PER_LITER);
          setHasPriceDoc(false);
        }
      },
      (err) =>
        handleSubError(
          err,
          `households/${householdId}/settings/pricing`,
          OperationType.GET
        )
    );

    const unsubMembers = onSnapshot(
      query(collection(db, 'households', householdId, 'members'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Member)
          .sort((a, b) => {
            if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
            return a.name.localeCompare(b.name);
          });
        setMembers(list);
      },
      (err) =>
        handleSubError(
          err,
          `households/${householdId}/members`,
          OperationType.LIST
        )
    );

    const unsubCustomers = onSnapshot(
      query(
        collection(db, 'households', householdId, 'customers'),
        orderBy('code', 'asc'),
        limit(1000)
      ),
      { includeMetadataChanges: true },
      (snap) => {
        const list: Customer[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Customer, 'id'>),
        }));
        setCustomers(list);
        setCustomersPendingWrites(snap.metadata.hasPendingWrites);
        setLoadingData(false);
      },
      (err) =>
        handleSubError(
          err,
          `households/${householdId}/customers`,
          OperationType.LIST
        )
    );

    const unsubTransactions = onSnapshot(
      query(
        collection(db, 'households', householdId, 'transactions'),
        orderBy('date', 'desc'),
        limit(5000)
      ),
      { includeMetadataChanges: true },
      (snap) => {
        const list: LedgerTransaction[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LedgerTransaction, 'id' | 'hasPendingWrites'>),
          hasPendingWrites: d.metadata.hasPendingWrites,
        }));
        setTransactions(list);
        setTxPendingWrites(snap.metadata.hasPendingWrites);
      },
      (err) =>
        handleSubError(
          err,
          `households/${householdId}/transactions`,
          OperationType.LIST
        )
    );

    return () => {
      unsubHousehold();
      unsubPricing();
      unsubMembers();
      unsubCustomers();
      unsubTransactions();
    };
  }, [authReady, isApprovedMember, user, householdId]);

  // Subscribe to join code setting ONLY when user is admin
  useEffect(() => {
    if (!authReady || !isApprovedMember || !isAdmin || !householdId) {
      setActiveJoinCode('');
      return;
    }

    const unsubJoin = onSnapshot(
      doc(db, 'households', householdId, 'settings', 'join'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as JoinCodeSetting;
          setActiveJoinCode(data.activeCode || '');
        } else {
          setActiveJoinCode('');
        }
      },
      (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
          return;
        }
        handleFirestoreError(
          err,
          OperationType.GET,
          `households/${householdId}/settings/join`
        );
      }
    );
    return unsubJoin;
  }, [authReady, isApprovedMember, isAdmin, householdId]);

  // Reconcile any offline-created customers once back online
  useEffect(() => {
    if (!isApprovedMember || !isOnline || !householdId) return;
    const pendingCustomers = customers.filter(
      (c) => c.codeStatus === 'pending' && !reconcilingIdsRef.current.has(c.id)
    );
    if (pendingCustomers.length === 0) return;

    for (const c of pendingCustomers) {
      reconcilingIdsRef.current.add(c.id);
      reconcilePendingCustomerCode(householdId, c.id).finally(() => {
        reconcilingIdsRef.current.delete(c.id);
      });
    }
  }, [isApprovedMember, isOnline, householdId, customers]);

  const currentDisplayName = useMemo(() => {
    if (myMembership?.name) return myMembership.name;
    return user?.displayName || user?.email?.split('@')[0] || 'খামারি';
  }, [myMembership, user]);

  // Compute each customer's balance directly from synced transactions
  const customerSummaries: CustomerSummary[] = useMemo(() => {
    const aggMap = new Map<
      string,
      {
        sales: number;
        payments: number;
        liters: number;
        lastDate: string | null;
      }
    >();

    for (const tx of transactions) {
      const current = aggMap.get(tx.customerId) ?? {
        sales: 0,
        payments: 0,
        liters: 0,
        lastDate: null,
      };
      if (tx.type === 'sale') {
        current.sales += tx.amount;
        current.liters += tx.liters;
      } else {
        current.payments += tx.amount;
      }
      if (!current.lastDate || tx.date > current.lastDate) {
        current.lastDate = tx.date;
      }
      aggMap.set(tx.customerId, current);
    }

    return customers.map((c) => {
      const agg = aggMap.get(c.id) ?? {
        sales: 0,
        payments: 0,
        liters: 0,
        lastDate: null,
      };
      const due = Math.round((agg.sales - agg.payments) * 100) / 100;
      return {
        ...c,
        totalSales: Math.round(agg.sales * 100) / 100,
        totalPayments: Math.round(agg.payments * 100) / 100,
        totalLiters: Math.round(agg.liters * 1000) / 1000,
        due,
        lastDate: agg.lastDate,
      };
    });
  }, [customers, transactions]);

  const selectedCustomer = useMemo(
    () =>
      customerSummaries.find((c) => c.id === selectedCustomerId) ?? null,
    [customerSummaries, selectedCustomerId]
  );

  const pendingCodeCount = useMemo(
    () => customers.filter((c) => c.codeStatus === 'pending').length,
    [customers]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F4] flex items-center justify-center p-4">
        <div className="w-9 h-9 rounded-full border-2 border-[#156F4B] border-t-transparent animate-spin" />
      </div>
    );
  }

  // Gate: Not logged in, loading household, no household yet, or removed from household
  if (!user || loadingUserDoc || (householdId && !membershipChecked) || !isApprovedMember) {
    return (
      <AuthScreen
        user={user}
        loadingUserDoc={
          Boolean(user) &&
          (loadingUserDoc || (Boolean(householdId) && !membershipChecked))
        }
        hasHouseholdPointer={Boolean(householdId)}
        isRemoved={isRemoved}
      />
    );
  }

  const activeHouseholdId = householdId!;

  const handleSaveCustomer = async (data: {
    name: string;
    phone: string;
    photoDataUrl: string;
  }) => {
    if (editingCustomer) {
      await updateCustomerProfile(activeHouseholdId, editingCustomer.id, data);
    } else {
      const created = await createCustomer({
        householdId: activeHouseholdId,
        ...data,
        uid: user.uid,
      });
      setSelectedCustomerId(created.id);
    }
  };

  const handleDeleteSelectedCustomer = async () => {
    if (!selectedCustomer || !isAdmin) return;
    const txIds = transactions
      .filter((t) => t.customerId === selectedCustomer.id)
      .map((t) => t.id);
    await deleteCustomerAndTransactions(
      activeHouseholdId,
      selectedCustomer.id,
      txIds
    );
    setSelectedCustomerId(null);
  };

  const handleAddTransaction = async (payload: {
    type: TransactionType;
    date: string;
    liters: number;
    pricePerLiter: number;
    amount: number;
    note: string;
  }) => {
    if (!selectedCustomer) return;
    await createLedgerTransaction({
      householdId: activeHouseholdId,
      customer: selectedCustomer,
      ...payload,
      uid: user.uid,
      soldByName: currentDisplayName,
    });
  };

  const navItems: Array<{ id: AppTab; label: string; icon: typeof BookOpen }> = [
    { id: 'ledger', label: 'খাতা', icon: BookOpen },
    { id: 'reports', label: 'হিসাব', icon: BarChart3 },
    { id: 'settings', label: 'সেটিংস', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7F4] text-[#17201B] pb-20 lg:pb-8">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-[#E4E7E2] pt-safe">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setActiveTab('ledger');
              setSelectedCustomerId(null);
            }}
            className="text-lg font-bold tracking-tight text-[#156F4B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            দুধের খাতা
          </button>

          <nav
            aria-label="প্রধান মেনু"
            className="hidden lg:flex items-center gap-6"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id !== 'ledger') setSelectedCustomerId(null);
                  }}
                  className={`py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#156F4B] border-[#156F4B]'
                      : 'text-[#526058] border-transparent hover:text-[#17201B]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <ConnectionBanner
              isOnline={isOnline}
              hasPendingWrites={customersPendingWrites || txPendingWrites}
              pendingCodeCount={pendingCodeCount}
            />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
        {activeTab === 'ledger' &&
          (selectedCustomer ? (
            <CustomerDetailView
              customer={selectedCustomer}
              transactions={transactions}
              currentPricePerLiter={pricePerLiter}
              isAdmin={isAdmin}
              onBack={() => setSelectedCustomerId(null)}
              onEditCustomer={() => {
                setEditingCustomer(selectedCustomer);
                setCustomerModalOpen(true);
              }}
              onDeleteCustomer={handleDeleteSelectedCustomer}
              onAddTransaction={handleAddTransaction}
              onDeleteTransaction={(txId) =>
                deleteLedgerTransaction(activeHouseholdId, txId)
              }
            />
          ) : (
            <CustomerListView
              customers={customerSummaries}
              transactions={transactions}
              pricePerLiter={pricePerLiter}
              loading={loadingData}
              onSelectCustomer={(id) => setSelectedCustomerId(id)}
              onOpenAddCustomer={() => {
                setEditingCustomer(null);
                setCustomerModalOpen(true);
              }}
            />
          ))}

        {activeTab === 'reports' && (
          <ReportsView transactions={transactions} members={members} />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            currentUid={user.uid}
            currentEmail={user.email || ''}
            currentDisplayName={currentDisplayName}
            householdName={householdName}
            isAdmin={isAdmin}
            pricePerLiter={pricePerLiter}
            activeJoinCode={activeJoinCode}
            members={members}
            onSavePrice={(newPrice) =>
              saveMilkPrice(activeHouseholdId, newPrice, user.uid, hasPriceDoc)
            }
            onGenerateJoinCode={() =>
              generateOrRegenerateJoinCode({
                householdId: activeHouseholdId,
                householdName,
                adminUid: user.uid,
                oldCode: activeJoinCode,
              })
            }
            onDisableJoinCode={() =>
              disableJoinCode({
                householdId: activeHouseholdId,
                adminUid: user.uid,
                oldCode: activeJoinCode,
              })
            }
            onRemoveMember={(memberUid) =>
              removeHouseholdMember(activeHouseholdId, memberUid)
            }
            onSignOut={() => signOut(auth)}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation Bar */}
      <nav
        aria-label="মোবাইল মেনু"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E7E2] pb-safe"
      >
        <div className="grid grid-cols-3 h-15">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'ledger') setSelectedCustomerId(null);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer transition-colors ${
                  active ? 'text-[#156F4B]' : 'text-[#5E6D64]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-bold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <CustomerFormModal
        open={customerModalOpen}
        editingCustomer={editingCustomer}
        onClose={() => {
          setCustomerModalOpen(false);
          setEditingCustomer(null);
        }}
        onSubmit={handleSaveCustomer}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LedgerShell />
    </ErrorBoundary>
  );
}
