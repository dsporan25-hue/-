import React, { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { formatTaka, parseNumberInput, toBnDigits } from '../utils/bn';
import type { Member } from '../types/ledger';

interface SettingsViewProps {
  currentUid: string;
  currentEmail: string;
  currentDisplayName: string;
  householdName: string;
  isAdmin: boolean;
  pricePerLiter: number;
  activeJoinCode: string;
  members: Member[];
  onSavePrice: (newPrice: number) => Promise<void>;
  onGenerateJoinCode: () => Promise<string>;
  onDisableJoinCode: () => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentUid,
  currentEmail,
  currentDisplayName,
  householdName,
  isAdmin,
  pricePerLiter,
  activeJoinCode,
  members,
  onSavePrice,
  onGenerateJoinCode,
  onDisableJoinCode,
  onRemoveMember,
  onSignOut,
}) => {
  const [priceInput, setPriceInput] = useState(toBnDigits(pricePerLiter));
  const [priceBusy, setPriceBusy] = useState(false);
  const [priceMsg, setPriceMsg] = useState('');
  const [priceErr, setPriceErr] = useState('');

  const [codeBusy, setCodeBusy] = useState(false);
  const [codeErr, setCodeErr] = useState('');
  const [copied, setCopied] = useState(false);

  const [memberToRemove, setMemberToRemove] = useState<Member | null>(null);
  const [removingMember, setRemovingMember] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  useEffect(() => {
    setPriceInput(toBnDigits(pricePerLiter));
  }, [pricePerLiter]);

  const handlePriceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPriceErr('');
    setPriceMsg('');
    const parsed = parseNumberInput(priceInput);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 5000) {
      setPriceErr('সঠিক দাম লিখুন (১ থেকে ৫,০০০ টাকার মধ্যে)।');
      return;
    }

    setPriceBusy(true);
    try {
      await onSavePrice(parsed);
      setPriceMsg('নতুন দুধের দর সেভ হয়েছে। পুরোনো হিসাব অপরিবর্তিত থাকবে।');
    } catch (err) {
      setPriceErr(err instanceof Error ? err.message : 'দাম সেভ করা যায়নি।');
    } finally {
      setPriceBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (!activeJoinCode) return;
    try {
      await navigator.clipboard.writeText(activeJoinCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCodeErr('ক্লিপবোর্ডে কপি করা যায়নি, কোডটি দেখে লিখে নিন।');
    }
  };

  const handleRegenerate = async () => {
    setCodeErr('');
    setCodeBusy(true);
    try {
      await onGenerateJoinCode();
    } catch (err) {
      setCodeErr(
        err instanceof Error ? err.message : 'জয়েন কোড তৈরি করা যায়নি।'
      );
    } finally {
      setCodeBusy(false);
    }
  };

  const handleDisable = async () => {
    setCodeErr('');
    setCodeBusy(true);
    try {
      await onDisableJoinCode();
    } catch (err) {
      setCodeErr(
        err instanceof Error ? err.message : 'জয়েন কোড বন্ধ করা যায়নি।'
      );
    } finally {
      setCodeBusy(false);
    }
  };

  const handleConfirmRemoveMember = async () => {
    if (!memberToRemove) return;
    setRemovingMember(true);
    try {
      await onRemoveMember(memberToRemove.uid);
      setMemberToRemove(null);
    } finally {
      setRemovingMember(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Current Account Info */}
      <section className="bg-white border border-[#E4E7E2] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#156F4B]">
            {householdName} · {isAdmin ? 'অ্যাডমিন' : 'সদস্য'}
          </div>
          <div className="text-lg font-bold text-[#17201B]">
            {currentDisplayName}
          </div>
          {currentEmail && (
            <div className="text-sm text-[#526058]">{currentEmail}</div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setConfirmSignOut(true)}
          className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D4DBD5] bg-white text-sm font-semibold text-[#17201B] hover:bg-[#F6F7F4] inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          লগআউট করুন
        </button>
      </section>

      {/* Milk Price Per Liter Setting */}
      <section className="bg-white border border-[#E4E7E2] rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[#17201B]">
            প্রতি লিটার দুধের দাম
          </h2>
          <p className="text-xs text-[#5E6D64] mt-0.5">
            বর্তমান দর {formatTaka(pricePerLiter)} / লিটার। দাম বদলালেও আগের বিক্রির হিসাব কখনো বদলাবে না।
          </p>
        </div>

        {isAdmin ? (
          <form onSubmit={handlePriceSubmit} className="space-y-3">
            {priceErr && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                {priceErr}
              </div>
            )}
            {priceMsg && (
              <div className="p-3 rounded-xl bg-[#EAF4EF] border border-[#CFE3D7] text-sm text-[#156F4B] flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{priceMsg}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1 max-w-xs">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-[#526058]">
                  ৳
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="প্রতি লিটার দাম"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="w-full min-h-[48px] pl-8 pr-4 py-2.5 rounded-xl border border-[#CED7D0] bg-white text-lg font-bold text-[#17201B] focus:outline-none focus:border-[#156F4B] tabular-nums"
                />
              </div>
              <button
                type="submit"
                disabled={priceBusy}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#156F4B] text-white font-semibold text-sm hover:bg-[#115A3C] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
              >
                {priceBusy ? 'সেভ হচ্ছে...' : 'দাম সেভ করুন'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-3.5 rounded-xl bg-[#F6F7F4] border border-[#E4E7E2] text-sm text-[#49574F]">
            শুধুমাত্র খাতার অ্যাডমিন দুধের দাম পরিবর্তন করতে পারবেন।
          </div>
        )}
      </section>

      {/* Admin 6-Digit Join Code Section */}
      {isAdmin && (
        <section className="bg-white border border-[#E4E7E2] rounded-2xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF4EF] text-[#156F4B] flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#17201B]">
                পরিবারের সদস্য যোগ করার কোড
              </h2>
              <p className="text-xs text-[#5E6D64] mt-0.5">
                পরিবারের অন্য কেউ Google দিয়ে লগইন করে এই ৬ সংখ্যার কোড দিলেই এই
                খাতায় যোগ হতে পারবেন।
              </p>
            </div>
          </div>

          {codeErr && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
              {codeErr}
            </div>
          )}

          <div className="p-4 rounded-2xl bg-[#F6F7F4] border border-[#E4E7E2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-[#5E6D64]">বর্তমান জয়েন কোড</div>
              {activeJoinCode ? (
                <div className="text-3xl font-bold tracking-[0.2em] text-[#156F4B] mt-1 font-mono-num">
                  {toBnDigits(activeJoinCode)}
                </div>
              ) : (
                <div className="text-base font-semibold text-[#526058] mt-1">
                  কোড বন্ধ আছে (নতুন সদস্য যোগ করা যাবে না)
                </div>
              )}
              {activeJoinCode && (
                <div className="text-xs text-[#5E6D64] mt-1 tabular-nums">
                  ইংরেজি সংখ্যা: {activeJoinCode}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeJoinCode && (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  disabled={codeBusy}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#CED7D0] bg-white text-sm font-semibold text-[#17201B] hover:bg-[#F1F3EF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-[#156F4B]" />
                      কপি হয়েছে
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      কপি
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleRegenerate}
                disabled={codeBusy}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#156F4B] text-white text-sm font-semibold hover:bg-[#115A3C] inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw
                  className={`w-4 h-4 ${codeBusy ? 'animate-spin' : ''}`}
                />
                {activeJoinCode ? 'নতুন কোড তৈরি' : 'কোড চালু করুন'}
              </button>

              {activeJoinCode && (
                <button
                  type="button"
                  onClick={handleDisable}
                  disabled={codeBusy}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-red-200 bg-white text-sm font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  <Ban className="w-4 h-4" />
                  বন্ধ করুন
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Household Members Management */}
      <section className="bg-white border border-[#E4E7E2] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#ECEFED] space-y-1">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#156F4B]" />
            <h2 className="text-lg font-bold text-[#17201B]">
              খাতার সদস্য তালিকা ({toBnDigits(members.length)} জন)
            </h2>
          </div>
          <p className="text-xs text-[#5E6D64]">
            সদস্যরা বিক্রি ও জমার হিসাব দেখতে এবং লিখতে পারবেন। কাউকে বাদ দিলে তাঁর
            প্রবেশাধিকার সঙ্গে সঙ্গে বন্ধ হয়ে যাবে।
          </p>
        </div>

        <ul className="divide-y divide-[#ECEFED]">
          {members.map((m) => {
            const isMemberAdmin = m.role === 'admin';
            const isSelf = m.uid === currentUid;
            return (
              <li
                key={m.uid}
                className="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold text-base text-[#17201B] flex items-center gap-2">
                    <span className="truncate">{m.name}</span>
                    {isMemberAdmin && (
                      <ShieldCheck className="w-4 h-4 text-[#156F4B] shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-[#5E6D64] flex flex-wrap items-center gap-x-2">
                    <span>{isMemberAdmin ? 'অ্যাডমিন' : 'সদস্য'}</span>
                    {m.email && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{m.email}</span>
                      </>
                    )}
                    {isSelf && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#156F4B] font-semibold">আপনি</span>
                      </>
                    )}
                  </div>
                </div>

                {isAdmin && !isSelf && (
                  <button
                    type="button"
                    onClick={() => setMemberToRemove(m)}
                    aria-label={`${m.name} সদস্যকে সরান`}
                    className="min-w-[42px] min-h-[42px] px-3 py-2 rounded-xl text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                    বাদ দিন
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <ConfirmModal
        open={Boolean(memberToRemove)}
        title="সদস্যকে খাতা থেকে বাদ দেবেন?"
        description={
          memberToRemove
            ? `"${memberToRemove.name}"-কে বাদ দিলে তিনি আর এই খাতার কোনো হিসাব দেখতে বা লিখতে পারবেন না। তবে তাঁর আগের লেখা হিসাব খাতায় থাকবে।`
            : ''
        }
        confirmLabel="হ্যাঁ, বাদ দিন"
        busy={removingMember}
        onConfirm={handleConfirmRemoveMember}
        onCancel={() => setMemberToRemove(null)}
      />

      <ConfirmModal
        open={confirmSignOut}
        title="লগআউট করবেন?"
        description="লগআউট করলে আবার Google অ্যাকাউন্ট দিয়ে ঢুকতে হবে। আপনার সব হিসাব নিরাপদে জমা আছে।"
        confirmLabel="হ্যাঁ, লগআউট"
        danger={false}
        onConfirm={async () => {
          setConfirmSignOut(false);
          await onSignOut();
        }}
        onCancel={() => setConfirmSignOut(false)}
      />
    </div>
  );
};
