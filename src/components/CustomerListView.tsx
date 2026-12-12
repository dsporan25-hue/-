import React, { useMemo, useState } from 'react';
import { ChevronRight, Plus, Search, Users, X } from 'lucide-react';
import { CustomerAvatar } from './CustomerAvatar';
import {
  formatBnNumber,
  formatDateShortBn,
  formatPhoneBn,
  formatTaka,
  getTodayIso,
  toBnDigits,
  toEnDigits,
} from '../utils/bn';
import type { CustomerSummary, LedgerTransaction } from '../types/ledger';

interface CustomerListViewProps {
  customers: CustomerSummary[];
  transactions: LedgerTransaction[];
  pricePerLiter: number;
  loading: boolean;
  onSelectCustomer: (customerId: string) => void;
  onOpenAddCustomer: () => void;
}

type DueFilter = 'all' | 'due' | 'paid';

export const CustomerListView: React.FC<CustomerListViewProps> = ({
  customers,
  transactions,
  pricePerLiter,
  loading,
  onSelectCustomer,
  onOpenAddCustomer,
}) => {
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState<DueFilter>('all');

  const todayIso = getTodayIso();

  const stats = useMemo(() => {
    const totalDue = customers.reduce((sum, c) => sum + Math.max(0, c.due), 0);
    const todaySale = transactions
      .filter((t) => t.type === 'sale' && t.date === todayIso)
      .reduce((sum, t) => sum + t.amount, 0);
    const todayLiters = transactions
      .filter((t) => t.type === 'sale' && t.date === todayIso)
      .reduce((sum, t) => sum + t.liters, 0);
    const dueCustomerCount = customers.filter((c) => c.due > 0.01).length;
    return { totalDue, todaySale, todayLiters, dueCustomerCount };
  }, [customers, transactions, todayIso]);

  const filteredCustomers = useMemo(() => {
    const qRaw = searchText.trim().toLowerCase();
    const qEn = toEnDigits(qRaw);

    return customers.filter((c) => {
      if (filter === 'due' && c.due <= 0.01) return false;
      if (filter === 'paid' && c.due > 0.01) return false;
      if (!qRaw) return true;

      const nameMatch = c.name.toLowerCase().includes(qRaw);
      const codeMatch =
        c.code.toLowerCase().includes(qEn) ||
        toBnDigits(c.code).includes(qRaw);
      const phoneMatch =
        c.phone &&
        (c.phone.includes(qEn) || toBnDigits(c.phone).includes(qRaw));
      return nameMatch || codeMatch || Boolean(phoneMatch);
    });
  }, [customers, filter, searchText]);

  return (
    <div className="space-y-5">
      {/* Top KPI Summary Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="col-span-2 lg:col-span-1 bg-white border border-[#E4E7E2] rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-[#5E6D64]">মোট বাকি পাওনা</div>
          <div className="text-2xl sm:text-3xl font-bold text-red-700 mt-1 tabular-nums">
            {formatTaka(stats.totalDue)}
          </div>
          <div className="text-xs text-[#5E6D64] mt-1 tabular-nums">
            {toBnDigits(stats.dueCustomerCount)} জন ক্রেতার কাছে বাকি
          </div>
        </div>

        <div className="bg-white border border-[#E4E7E2] rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-[#5E6D64]">আজকের বিক্রি</div>
          <div className="text-xl sm:text-2xl font-bold text-[#156F4B] mt-1 tabular-nums">
            {formatTaka(stats.todaySale)}
          </div>
          <div className="text-xs text-[#5E6D64] mt-1 tabular-nums">
            {formatBnNumber(stats.todayLiters, 2)} লিটার
          </div>
        </div>

        <div className="bg-white border border-[#E4E7E2] rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-[#5E6D64]">মোট ক্রেতা</div>
          <div className="text-xl sm:text-2xl font-bold text-[#17201B] mt-1 tabular-nums">
            {toBnDigits(customers.length)} জন
          </div>
          <div className="text-xs text-[#5E6D64] mt-1 tabular-nums">
            বর্তমান দর {formatTaka(pricePerLiter)} / লিটার
          </div>
        </div>

        <div className="hidden lg:flex bg-[#156F4B] text-white rounded-2xl p-5 flex-col justify-between">
          <div>
            <div className="text-xs text-white/80">নতুন ক্রেতা</div>
            <div className="text-base font-bold mt-0.5">
              নতুন খাতা খুলুন
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAddCustomer}
            className="mt-3 w-full min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#156F4B] font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#F2F7F4] active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            নতুন ক্রেতা যোগ করুন
          </button>
        </div>
      </section>

      {/* Search + Filter + Mobile Add CTA */}
      <section className="bg-white border border-[#E4E7E2] rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#E7EBE6] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B7A71] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="নাম বা ৪ সংখ্যার কোড দিয়ে খুঁজুন (যেমন: ০০০১ বা করিম)"
                className="w-full min-h-[46px] pl-10 pr-10 py-2.5 rounded-xl border border-[#CED7D0] bg-[#FBFBF9] text-sm sm:text-base text-[#17201B] placeholder:text-[#8E9B93] focus:outline-none focus:bg-white focus:border-[#156F4B] focus:ring-2 focus:ring-[#156F4B]/15"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  aria-label="খোঁজা মুছুন"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#5E6D64] hover:bg-[#ECEFED] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenAddCustomer}
              className="lg:hidden min-h-[46px] px-4 py-2.5 rounded-xl bg-[#156F4B] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#115A3C] active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              নতুন ক্রেতা
            </button>
          </div>

          {/* Interactive Filter Segmented Control */}
          <div className="flex items-center gap-1 p-1 bg-[#F1F3EF] rounded-xl w-full sm:w-fit">
            {(
              [
                { id: 'all', label: `সবাই (${toBnDigits(customers.length)})` },
                {
                  id: 'due',
                  label: `বাকি আছে (${toBnDigits(stats.dueCustomerCount)})`,
                },
                {
                  id: 'paid',
                  label: `পরিশোধিত (${toBnDigits(
                    customers.length - stats.dueCustomerCount
                  )})`,
                },
              ] as Array<{ id: DueFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`flex-1 sm:flex-initial min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-[#17201B] shadow-xs'
                    : 'text-[#526058] hover:text-[#17201B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Customer List */}
        {loading ? (
          <div className="p-10 text-center space-y-2">
            <div className="w-8 h-8 mx-auto rounded-full border-2 border-[#156F4B] border-t-transparent animate-spin" />
            <p className="text-sm text-[#5E6D64]">ক্রেতাদের খাতা লোড হচ্ছে...</p>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F1F3EF] text-[#5E6D64] flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-bold text-[#17201B]">
                {customers.length === 0
                  ? 'এখনো কোনো ক্রেতা যোগ করা হয়নি'
                  : 'কোনো ক্রেতা খুঁজে পাওয়া যায়নি'}
              </p>
              <p className="text-sm text-[#5E6D64]">
                {customers.length === 0
                  ? 'উপরের "নতুন ক্রেতা" বোতামে চেপে প্রথম ক্রেতা যোগ করুন।'
                  : 'অন্য নাম বা ৪ সংখ্যার কোড দিয়ে খুঁজে দেখুন।'}
              </p>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-[#ECEFED]">
            {filteredCustomers.map((customer) => {
              const hasDue = customer.due > 0.01;
              const isAdvance = customer.due < -0.01;
              return (
                <li key={customer.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(customer.id)}
                    className="w-full min-h-[72px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAF7] active:bg-[#F1F5F0] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <CustomerAvatar
                        name={customer.name}
                        photoDataUrl={customer.photoDataUrl}
                        size="md"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-base text-[#17201B] truncate">
                            {customer.name}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5E6D64]">
                          <span className="font-mono-num font-semibold text-[#156F4B]">
                            {customer.codeStatus === 'pending'
                              ? 'অফলাইন কোড'
                              : `#${toBnDigits(customer.code)}`}
                          </span>
                          {customer.phone && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {formatPhoneBn(customer.phone)}
                              </span>
                            </>
                          )}
                          {customer.lastDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                শেষ লেনদেন {formatDateShortBn(customer.lastDate)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div
                          className={`text-base sm:text-lg font-bold tabular-nums ${
                            hasDue
                              ? 'text-red-700'
                              : isAdvance
                              ? 'text-[#156F4B]'
                              : 'text-[#324038]'
                          }`}
                        >
                          {isAdvance
                            ? `${formatTaka(Math.abs(customer.due))}`
                            : formatTaka(Math.max(0, customer.due))}
                        </div>
                        <div className="text-[11px] text-[#5E6D64]">
                          {hasDue ? 'বাকি' : isAdvance ? 'অগ্রিম জমা' : 'পরিশোধ'}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#8E9B93]" />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
