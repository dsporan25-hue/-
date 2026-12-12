import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Calendar,
  Droplets,
  Pencil,
  Phone,
  Trash2,
} from 'lucide-react';
import { CustomerAvatar } from './CustomerAvatar';
import { ConfirmModal } from './ConfirmModal';
import {
  formatBnNumber,
  formatDateBn,
  formatLiters,
  formatPhoneBn,
  formatTaka,
  getTodayIso,
  parseNumberInput,
  toBnDigits,
} from '../utils/bn';
import type {
  CustomerSummary,
  LedgerTransaction,
  TransactionType,
} from '../types/ledger';

interface CustomerDetailViewProps {
  customer: CustomerSummary;
  transactions: LedgerTransaction[];
  currentPricePerLiter: number;
  isAdmin: boolean;
  onBack: () => void;
  onEditCustomer: () => void;
  onDeleteCustomer: () => Promise<void>;
  onAddTransaction: (payload: {
    type: TransactionType;
    date: string;
    liters: number;
    pricePerLiter: number;
    amount: number;
    note: string;
  }) => Promise<void>;
  onDeleteTransaction: (txId: string) => Promise<void>;
}

const QUICK_LITERS = ['0.5', '1', '1.5', '2', '3', '5'];

export const CustomerDetailView: React.FC<CustomerDetailViewProps> = ({
  customer,
  transactions,
  currentPricePerLiter,
  isAdmin,
  onBack,
  onEditCustomer,
  onDeleteCustomer,
  onAddTransaction,
  onDeleteTransaction,
}) => {
  const [entryMode, setEntryMode] = useState<TransactionType>('sale');
  const [litersInput, setLitersInput] = useState('');
  const [paymentInput, setPaymentInput] = useState('');
  const [dateInput, setDateInput] = useState(getTodayIso());
  const [noteInput, setNoteInput] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [confirmDeleteCustomerOpen, setConfirmDeleteCustomerOpen] =
    useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState(false);
  const [txToDelete, setTxToDelete] = useState<LedgerTransaction | null>(null);
  const [deletingTx, setDeletingTx] = useState(false);

  const parsedLiters = parseNumberInput(litersInput);
  const calculatedSaleAmount =
    Number.isFinite(parsedLiters) && parsedLiters > 0
      ? Math.round(parsedLiters * currentPricePerLiter * 100) / 100
      : 0;

  const parsedPayment = parseNumberInput(paymentInput);

  const customerTxs = useMemo(() => {
    return transactions
      .filter((t) => t.customerId === customer.id)
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        const aSec = a.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER;
        const bSec = b.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER;
        return bSec - aSec;
      });
  }, [transactions, customer.id]);

  const handleSubmitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
      setFormError('সঠিক তারিখ নির্বাচন করুন।');
      return;
    }

    if (entryMode === 'sale') {
      if (!Number.isFinite(parsedLiters) || parsedLiters <= 0) {
        setFormError('কত লিটার দুধ বিক্রি হয়েছে তা লিখুন (যেমন: ১.৫)।');
        return;
      }
      if (parsedLiters > 10000) {
        setFormError('লিটারের পরিমাণ ১০,০০০-এর বেশি হতে পারবে না।');
        return;
      }

      setSubmitting(true);
      try {
        await onAddTransaction({
          type: 'sale',
          date: dateInput,
          liters: parsedLiters,
          pricePerLiter: currentPricePerLiter,
          amount: calculatedSaleAmount,
          note: noteInput,
        });
        setLitersInput('');
        setNoteInput('');
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'হিসাব সেভ করা যায়নি।'
        );
      } finally {
        setSubmitting(false);
      }
    } else {
      if (!Number.isFinite(parsedPayment) || parsedPayment <= 0) {
        setFormError('জমা টাকার পরিমাণ লিখুন।');
        return;
      }
      if (parsedPayment > 50000000) {
        setFormError('টাকার পরিমাণ সঠিক নয়।');
        return;
      }

      setSubmitting(true);
      try {
        await onAddTransaction({
          type: 'payment',
          date: dateInput,
          liters: 0,
          pricePerLiter: 0,
          amount: parsedPayment,
          note: noteInput,
        });
        setPaymentInput('');
        setNoteInput('');
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'জমা সেভ করা যায়নি।'
        );
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleConfirmDeleteCustomer = async () => {
    setDeletingCustomer(true);
    try {
      await onDeleteCustomer();
      setConfirmDeleteCustomerOpen(false);
    } finally {
      setDeletingCustomer(false);
    }
  };

  const handleConfirmDeleteTx = async () => {
    if (!txToDelete) return;
    setDeletingTx(true);
    try {
      await onDeleteTransaction(txToDelete.id);
      setTxToDelete(null);
    } finally {
      setDeletingTx(false);
    }
  };

  const hasDue = customer.due > 0.01;
  const isAdvance = customer.due < -0.01;

  return (
    <div className="space-y-5">
      {/* Top Customer Profile Card */}
      <section className="bg-white border border-[#E4E7E2] rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-3 py-2 -ml-2 rounded-xl text-sm font-semibold text-[#17201B] hover:bg-[#F1F3EF] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            সব ক্রেতা
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEditCustomer}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-[#D4DBD5] text-xs sm:text-sm font-semibold text-[#17201B] hover:bg-[#F6F7F4] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              সম্পাদনা
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setConfirmDeleteCustomerOpen(true)}
                aria-label="ক্রেতা মুছুন"
                className="min-w-[42px] min-h-[42px] px-3 py-2 rounded-xl border border-red-200 text-xs sm:text-sm font-semibold text-red-700 hover:bg-red-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">মুছুন</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <CustomerAvatar
            name={customer.name}
            photoDataUrl={customer.photoDataUrl}
            size="lg"
          />
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-[#17201B] truncate">
              {customer.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#526058]">
              <span className="font-mono-num font-semibold text-[#156F4B]">
                {customer.codeStatus === 'pending'
                  ? 'অফলাইন (অনলাইনে এলে কোড পাবে)'
                  : `কোড #${toBnDigits(customer.code)}`}
              </span>
              {customer.phone && (
                <>
                  <span aria-hidden="true">·</span>
                  <a
                    href={`tel:${customer.phone}`}
                    className="inline-flex items-center gap-1 text-[#17201B] hover:underline tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#156F4B]" />
                    {formatPhoneBn(customer.phone)}
                  </a>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Balance Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#ECEFED]">
          <div>
            <div className="text-xs text-[#5E6D64]">
              {isAdvance ? 'অগ্রিম জমা' : 'বর্তমান বাকি'}
            </div>
            <div
              className={`text-xl sm:text-2xl font-bold tabular-nums mt-0.5 ${
                hasDue
                  ? 'text-red-700'
                  : isAdvance
                  ? 'text-[#156F4B]'
                  : 'text-[#17201B]'
              }`}
            >
              {formatTaka(Math.abs(customer.due))}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#5E6D64]">মোট বিক্রি</div>
            <div className="text-lg font-bold text-[#17201B] tabular-nums mt-0.5">
              {formatTaka(customer.totalSales)}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#5E6D64]">মোট জমা</div>
            <div className="text-lg font-bold text-[#156F4B] tabular-nums mt-0.5">
              {formatTaka(customer.totalPayments)}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#5E6D64]">মোট দুধ</div>
            <div className="text-lg font-bold text-[#17201B] tabular-nums mt-0.5">
              {formatLiters(customer.totalLiters)}
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Entry Form + Transaction Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Add Sale / Add Payment */}
        <section className="lg:col-span-5 bg-white border border-[#E4E7E2] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F3EF] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setEntryMode('sale');
                setFormError('');
              }}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                entryMode === 'sale'
                  ? 'bg-[#156F4B] text-white'
                  : 'text-[#49574F] hover:text-[#17201B]'
              }`}
            >
              <Droplets className="w-4 h-4" />
              দুধ বিক্রি
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMode('payment');
                setFormError('');
              }}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                entryMode === 'payment'
                  ? 'bg-[#17201B] text-white'
                  : 'text-[#49574F] hover:text-[#17201B]'
              }`}
            >
              <Banknote className="w-4 h-4" />
              টাকা জমা
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmitEntry} className="space-y-4">
            {entryMode === 'sale' ? (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="sale-liters"
                      className="text-sm font-semibold text-[#17201B]"
                    >
                      পরিমাণ (লিটার) *
                    </label>
                    <span className="text-xs text-[#5E6D64] tabular-nums">
                      দর {formatTaka(currentPricePerLiter)} / লিটার
                    </span>
                  </div>

                  <input
                    id="sale-liters"
                    type="text"
                    inputMode="decimal"
                    placeholder="যেমন: ১.৫"
                    value={litersInput}
                    onChange={(e) => setLitersInput(e.target.value)}
                    className="w-full min-h-[52px] px-4 py-2.5 rounded-xl border border-[#CED7D0] bg-white text-xl font-bold text-[#17201B] placeholder:text-[#96A39B] focus:outline-none focus:border-[#156F4B] focus:ring-2 focus:ring-[#156F4B]/15 tabular-nums"
                  />

                  <div className="grid grid-cols-6 gap-1.5">
                    {QUICK_LITERS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setLitersInput(toBnDigits(q))}
                        className="min-h-[38px] rounded-lg border border-[#DCE2DC] bg-[#F8FAF7] text-xs font-bold text-[#17201B] hover:border-[#156F4B] hover:bg-[#EAF4EF] transition-colors cursor-pointer tabular-nums"
                      >
                        {toBnDigits(q)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Auto-calculated Taka summary */}
                <div className="p-3.5 rounded-xl bg-[#EAF4EF] border border-[#CFE3D7] flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[#17201B]">
                    মোট হিসাব
                  </span>
                  <span className="text-xl font-bold text-[#156F4B] tabular-nums">
                    {formatTaka(calculatedSaleAmount)}
                  </span>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="payment-amount"
                    className="text-sm font-semibold text-[#17201B]"
                  >
                    জমা টাকার পরিমাণ (৳) *
                  </label>
                  {customer.due > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentInput(toBnDigits(Math.round(customer.due * 100) / 100))
                      }
                      className="text-xs font-semibold text-[#156F4B] hover:underline cursor-pointer tabular-nums"
                    >
                      পুরো বাকি ({formatTaka(customer.due)})
                    </button>
                  )}
                </div>

                <input
                  id="payment-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="যেমন: ৫০০"
                  value={paymentInput}
                  onChange={(e) => setPaymentInput(e.target.value)}
                  className="w-full min-h-[52px] px-4 py-2.5 rounded-xl border border-[#CED7D0] bg-white text-xl font-bold text-[#17201B] placeholder:text-[#96A39B] focus:outline-none focus:border-[#156F4B] focus:ring-2 focus:ring-[#156F4B]/15 tabular-nums"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="entry-date"
                  className="block text-sm font-semibold text-[#17201B]"
                >
                  তারিখ
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#6B7A71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="entry-date"
                    type="date"
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                    className="w-full min-h-[46px] pl-9 pr-3 py-2 rounded-xl border border-[#CED7D0] bg-white text-sm font-medium text-[#17201B] focus:outline-none focus:border-[#156F4B]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="entry-note"
                  className="block text-sm font-semibold text-[#17201B]"
                >
                  মন্তব্য (ঐচ্ছিক)
                </label>
                <input
                  id="entry-note"
                  type="text"
                  maxLength={120}
                  placeholder="সকাল / বিকাল / নোট"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#CED7D0] bg-white text-sm text-[#17201B] placeholder:text-[#96A39B] focus:outline-none focus:border-[#156F4B]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-bold text-base text-white active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer ${
                entryMode === 'sale'
                  ? 'bg-[#156F4B] hover:bg-[#115A3C]'
                  : 'bg-[#17201B] hover:bg-[#2A3830]'
              }`}
            >
              {submitting
                ? 'সেভ হচ্ছে...'
                : entryMode === 'sale'
                ? 'বিক্রি খাতায় লিখুন'
                : 'টাকা জমা লিখুন'}
            </button>
          </form>
        </section>

        {/* Right: Customer Transaction History */}
        <section className="lg:col-span-7 bg-white border border-[#E4E7E2] rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-[#ECEFED] flex items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-[#17201B]">
              লেনদেনের বিবরণ
            </h2>
            <span className="text-xs font-medium text-[#5E6D64] tabular-nums">
              মোট {toBnDigits(customerTxs.length)} টি হিসাব
            </span>
          </div>

          {customerTxs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#5E6D64]">
              এই ক্রেতার এখনো কোনো বিক্রি বা জমার হিসাব লেখা হয়নি।
            </div>
          ) : (
            <ul className="divide-y divide-[#ECEFED]">
              {customerTxs.map((tx) => {
                const isSale = tx.type === 'sale';
                return (
                  <li
                    key={tx.id}
                    className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={`text-sm font-bold ${
                            isSale ? 'text-[#17201B]' : 'text-[#156F4B]'
                          }`}
                        >
                          {isSale
                            ? `${formatLiters(tx.liters)} দুধ বিক্রি`
                            : 'নগদ টাকা জমা'}
                        </span>
                        {isSale && (
                          <span className="text-xs text-[#5E6D64] tabular-nums">
                            ({formatBnNumber(tx.liters)} × {formatTaka(tx.pricePerLiter)})
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5E6D64]">
                        <span>{formatDateBn(tx.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span>লিখেছেন: {tx.soldByName}</span>
                        {tx.note && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#324038]">{tx.note}</span>
                          </>
                        )}
                        {tx.hasPendingWrites && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 font-medium">
                              সিঙ্কের অপেক্ষায়
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div
                          className={`text-base font-bold tabular-nums ${
                            isSale ? 'text-[#17201B]' : 'text-[#156F4B]'
                          }`}
                        >
                          {isSale ? formatTaka(tx.amount) : `-${formatTaka(tx.amount)}`}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setTxToDelete(tx)}
                        aria-label="এই হিসাব মুছুন"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#7D8A82] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Confirm Delete Customer */}
      <ConfirmModal
        open={confirmDeleteCustomerOpen}
        title="ক্রেতার খাতা মুছে ফেলবেন?"
        description={`"${customer.name}" এবং তাঁর সব বিক্রি ও জমার (${toBnDigits(
          customerTxs.length
        )} টি) হিসাব স্থায়ীভাবে মুছে যাবে। এই কাজটি আর ফিরিয়ে আনা যাবে না।`}
        busy={deletingCustomer}
        onConfirm={handleConfirmDeleteCustomer}
        onCancel={() => setConfirmDeleteCustomerOpen(false)}
      />

      {/* Confirm Delete Single Transaction */}
      <ConfirmModal
        open={Boolean(txToDelete)}
        title="এই হিসাবটি মুছে ফেলবেন?"
        description={
          txToDelete
            ? `${formatDateBn(txToDelete.date)} তারিখের ${
                txToDelete.type === 'sale'
                  ? `${formatLiters(txToDelete.liters)} (${formatTaka(
                      txToDelete.amount
                    )}) বিক্রি`
                  : `${formatTaka(txToDelete.amount)} টাকা জমা`
              } হিসাব থেকে মুছে ফেলা হবে।`
            : ''
        }
        busy={deletingTx}
        onConfirm={handleConfirmDeleteTx}
        onCancel={() => setTxToDelete(null)}
      />
    </div>
  );
};
