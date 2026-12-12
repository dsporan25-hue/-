import React, { useMemo } from 'react';
import {
  formatBnNumber,
  formatDateShortBn,
  formatLiters,
  formatTaka,
  getLast6MonthsRanges,
  getLast6WeeksRanges,
  getMonthRange,
  getTodayIso,
  getWeekRangeSatToFri,
  toBnDigits,
} from '../utils/bn';
import type { LedgerTransaction, Member } from '../types/ledger';

interface ReportsViewProps {
  transactions: LedgerTransaction[];
  members: Member[];
}

interface PeriodBucket {
  liters: number;
  sales: number;
  payments: number;
  count: number;
}

function summarizeRange(
  transactions: LedgerTransaction[],
  startIso: string,
  endIso: string
): PeriodBucket {
  let liters = 0;
  let sales = 0;
  let payments = 0;
  let count = 0;

  for (const tx of transactions) {
    if (tx.date >= startIso && tx.date <= endIso) {
      count += 1;
      if (tx.type === 'sale') {
        liters += tx.liters;
        sales += tx.amount;
      } else {
        payments += tx.amount;
      }
    }
  }
  return { liters, sales, payments, count };
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  transactions,
  members,
}) => {
  const todayIso = getTodayIso();
  const weekRange = useMemo(() => getWeekRangeSatToFri(new Date()), []);
  const monthRange = useMemo(() => getMonthRange(new Date()), []);
  const sixWeeks = useMemo(() => getLast6WeeksRanges(new Date()), []);
  const sixMonths = useMemo(() => getLast6MonthsRanges(new Date()), []);

  const todaySummary = useMemo(
    () => summarizeRange(transactions, todayIso, todayIso),
    [transactions, todayIso]
  );

  const weekSummary = useMemo(
    () => summarizeRange(transactions, weekRange.startIso, weekRange.endIso),
    [transactions, weekRange]
  );

  const monthSummary = useMemo(
    () => summarizeRange(transactions, monthRange.startIso, monthRange.endIso),
    [transactions, monthRange]
  );

  const weeklyRows = useMemo(() => {
    return sixWeeks.map((w) => ({
      ...w,
      ...summarizeRange(transactions, w.startIso, w.endIso),
    }));
  }, [sixWeeks, transactions]);

  const maxWeeklySales = useMemo(
    () => Math.max(1, ...weeklyRows.map((w) => w.sales)),
    [weeklyRows]
  );

  const monthlyRows = useMemo(() => {
    return sixMonths.map((m) => ({
      ...m,
      ...summarizeRange(transactions, m.startIso, m.endIso),
    }));
  }, [sixMonths, transactions]);

  const maxMonthlySales = useMemo(
    () => Math.max(1, ...monthlyRows.map((m) => m.sales)),
    [monthlyRows]
  );

  const memberSalesThisMonth = useMemo(() => {
    const memberByUid = new Map<string, Member>();
    for (const m of members) {
      memberByUid.set(m.uid, m);
    }

    const grouped = new Map<
      string,
      {
        uid: string;
        name: string;
        email: string;
        liters: number;
        sales: number;
        payments: number;
        saleCount: number;
      }
    >();

    for (const tx of transactions) {
      if (tx.date < monthRange.startIso || tx.date > monthRange.endIso) continue;
      const uid = tx.soldByUid || 'unknown';
      const memberDoc = memberByUid.get(uid);
      const existing = grouped.get(uid) ?? {
        uid,
        name: memberDoc?.name || tx.soldByName || 'সদস্য',
        email: memberDoc?.email || '',
        liters: 0,
        sales: 0,
        payments: 0,
        saleCount: 0,
      };
      if (tx.type === 'sale') {
        existing.liters += tx.liters;
        existing.sales += tx.amount;
        existing.saleCount += 1;
      } else {
        existing.payments += tx.amount;
      }
      grouped.set(uid, existing);
    }

    return Array.from(grouped.values()).sort((a, b) => b.sales - a.sales);
  }, [transactions, members, monthRange]);

  return (
    <div className="space-y-5">
      {/* Top 3 Period Cards: Today, This Week (Sat-Fri), This Month */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E4E7E2] rounded-2xl p-5 space-y-2">
          <div className="text-xs font-semibold text-[#5E6D64]">
            আজকের হিসাব · {formatDateShortBn(todayIso)}
          </div>
          <div className="text-2xl font-bold text-[#156F4B] tabular-nums">
            {formatTaka(todaySummary.sales)}
          </div>
          <div className="flex items-center justify-between text-xs text-[#526058] pt-1 border-t border-[#ECEFED] tabular-nums">
            <span>দুধ: {formatLiters(todaySummary.liters)}</span>
            <span>আদায়: {formatTaka(todaySummary.payments)}</span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E7E2] rounded-2xl p-5 space-y-2">
          <div className="text-xs font-semibold text-[#5E6D64]">
            এই সপ্তাহ (শনি – শুক্র) · {formatDateShortBn(weekRange.startIso)} –{' '}
            {formatDateShortBn(weekRange.endIso)}
          </div>
          <div className="text-2xl font-bold text-[#17201B] tabular-nums">
            {formatTaka(weekSummary.sales)}
          </div>
          <div className="flex items-center justify-between text-xs text-[#526058] pt-1 border-t border-[#ECEFED] tabular-nums">
            <span>দুধ: {formatLiters(weekSummary.liters)}</span>
            <span>আদায়: {formatTaka(weekSummary.payments)}</span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E7E2] rounded-2xl p-5 space-y-2">
          <div className="text-xs font-semibold text-[#5E6D64]">
            এই মাস · {monthRange.labelBn}
          </div>
          <div className="text-2xl font-bold text-[#17201B] tabular-nums">
            {formatTaka(monthSummary.sales)}
          </div>
          <div className="flex items-center justify-between text-xs text-[#526058] pt-1 border-t border-[#ECEFED] tabular-nums">
            <span>দুধ: {formatLiters(monthSummary.liters)}</span>
            <span>আদায়: {formatTaka(monthSummary.payments)}</span>
          </div>
        </div>
      </section>

      {/* Sales per Household Member This Month */}
      <section className="bg-white border border-[#E4E7E2] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEFED] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#17201B]">
              এই মাসে সদস্য অনুযায়ী বিক্রি
            </h2>
            <p className="text-xs text-[#5E6D64]">
              {monthRange.labelBn} — পরিবারের কে কত লিটার দুধ বিক্রি ও টাকা আদায় করেছেন
            </p>
          </div>
        </div>

        {memberSalesThisMonth.length === 0 ? (
          <div className="p-6 text-sm text-[#5E6D64] text-center">
            এই মাসে এখনো কোনো বিক্রির হিসাব নেই।
          </div>
        ) : (
          <ul className="divide-y divide-[#ECEFED]">
            {memberSalesThisMonth.map((row) => (
              <li
                key={row.uid}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold text-base text-[#17201B]">
                    {row.name}
                  </div>
                  <div className="text-xs text-[#5E6D64] flex flex-wrap items-center gap-x-2 tabular-nums">
                    {row.email && (
                      <>
                        <span>{row.email}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span>{toBnDigits(row.saleCount)} টি বিক্রি</span>
                    <span aria-hidden="true">·</span>
                    <span>আদায় {formatTaka(row.payments)}</span>
                  </div>
                </div>

                <div className="sm:text-right flex sm:block items-baseline justify-between gap-3 shrink-0">
                  <div className="text-base sm:text-lg font-bold text-[#156F4B] tabular-nums">
                    {formatTaka(row.sales)}
                  </div>
                  <div className="text-xs font-medium text-[#526058] tabular-nums">
                    {formatBnNumber(row.liters, 2)} লিটার
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Last 6 Weeks & Last 6 Months */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E4E7E2] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEFED]">
            <h2 className="text-base sm:text-lg font-bold text-[#17201B]">
              গত ৬ সপ্তাহের হিসাব
            </h2>
            <p className="text-xs text-[#5E6D64]">
              প্রতিটি সপ্তাহ শনিবার থেকে শুরু হয়ে শুক্রবারে শেষ
            </p>
          </div>

          <ul className="divide-y divide-[#ECEFED]">
            {weeklyRows.map((w) => {
              const barPct =
                w.sales > 0 ? Math.max(4, Math.round((w.sales / maxWeeklySales) * 100)) : 0;
              return (
                <li key={w.key} className="px-5 py-3.5 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-[#17201B]">
                      {w.labelBn}
                    </span>
                    <span className="text-base font-bold text-[#156F4B] tabular-nums shrink-0">
                      {formatTaka(w.sales)}
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-[#F1F3EF] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#156F4B]"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#5E6D64] tabular-nums">
                    <span>দুধ: {formatLiters(w.liters)}</span>
                    <span>আদায়: {formatTaka(w.payments)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="bg-white border border-[#E4E7E2] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEFED]">
            <h2 className="text-base sm:text-lg font-bold text-[#17201B]">
              গত ৬ মাসের হিসাব
            </h2>
            <p className="text-xs text-[#5E6D64]">
              মাসভিত্তিক মোট দুধ বিক্রি ও টাকা আদায়ের বিবরণ
            </p>
          </div>

          <ul className="divide-y divide-[#ECEFED]">
            {monthlyRows.map((m) => {
              const barPct =
                m.sales > 0 ? Math.max(4, Math.round((m.sales / maxMonthlySales) * 100)) : 0;
              return (
                <li key={m.key} className="px-5 py-3.5 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-[#17201B]">
                      {m.labelBn}
                    </span>
                    <span className="text-base font-bold text-[#17201B] tabular-nums shrink-0">
                      {formatTaka(m.sales)}
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-[#F1F3EF] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2E7D5B]"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#5E6D64] tabular-nums">
                    <span>দুধ: {formatLiters(m.liters)}</span>
                    <span>আদায়: {formatTaka(m.payments)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
};
