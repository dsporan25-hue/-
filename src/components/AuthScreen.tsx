import React, { useState } from 'react';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowRight,
  BookPlus,
  KeyRound,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import { auth } from '../firebase/config';
import {
  createHouseholdForUser,
  joinHouseholdWithCode,
  resetRemovedUserHousehold,
} from '../firebase/ledgerService';
import { toEnDigits } from '../utils/bn';

interface AuthScreenProps {
  user: User | null;
  loadingUserDoc: boolean;
  hasHouseholdPointer: boolean;
  isRemoved: boolean;
}

function mapGoogleAuthErrorToBangla(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Google লগইন উইন্ডোটি বন্ধ করা হয়েছে। আবার চেষ্টা করুন।';
  }
  if (msg.includes('auth/popup-blocked')) {
    return 'ব্রাউজার পপ-আপ আটকে দিয়েছে। পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।';
  }
  if (msg.includes('auth/unauthorized-domain')) {
    return 'এই ওয়েব ডোমেইনটি ফায়ারবেজ Authorized Domains-এ যোগ করা হয়নি।';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return 'ফায়ারবেজ কনসোলে Google Sign-In চালু করা হয়নি।';
  }
  if (msg.includes('auth/network-request-failed')) {
    return 'লগইন করার জন্য ইন্টারনেট সংযোগ প্রয়োজন।';
  }
  return msg;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  user,
  loadingUserDoc,
  hasHouseholdPointer,
  isRemoved,
}) => {
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [mode, setMode] = useState<'choose' | 'join' | 'create'>('choose');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [householdNameInput, setHouseholdNameInput] = useState(
    'আমার দুধের খাতা'
  );

  const handleGoogleSignIn = async () => {
    setErrorText('');
    setBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setErrorText(mapGoogleAuthErrorToBangla(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorText('');
    const name = householdNameInput.trim();
    if (!name) {
      setErrorText('খাতার একটি নাম লিখুন।');
      return;
    }

    setBusy(true);
    try {
      await createHouseholdForUser({ user, householdName: name });
    } catch (err) {
      setErrorText(mapGoogleAuthErrorToBangla(err));
    } finally {
      setBusy(false);
    }
  };

  const handleJoinHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorText('');
    const cleanCode = toEnDigits(joinCodeInput).replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setErrorText('অ্যাডমিনের কাছ থেকে পাওয়া ৬ সংখ্যার জয়েন কোড দিন।');
      return;
    }

    setBusy(true);
    try {
      await joinHouseholdWithCode({ user, code: cleanCode });
    } catch (err) {
      setErrorText(mapGoogleAuthErrorToBangla(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveRemovedHousehold = async () => {
    if (!user) return;
    setBusy(true);
    setErrorText('');
    try {
      await resetRemovedUserHousehold(user.uid);
      setMode('choose');
    } catch (err) {
      setErrorText(mapGoogleAuthErrorToBangla(err));
    } finally {
      setBusy(false);
    }
  };

  // Loading user's household pointer or membership
  if (user && loadingUserDoc) {
    return (
      <div className="min-h-screen bg-[#F6F7F4] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#E4E7E2] rounded-2xl p-6 text-center space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full border-2 border-[#156F4B] border-t-transparent animate-spin" />
          <p className="text-base font-semibold text-[#17201B]">
            আপনার খাতা খোঁজা হচ্ছে...
          </p>
          <p className="text-xs text-[#5E6D64]">অনুগ্রহ করে একটু অপেক্ষা করুন</p>
        </div>
      </div>
    );
  }

  // Signed-in user who was removed by the household admin
  if (user && hasHouseholdPointer && isRemoved) {
    return (
      <div className="min-h-screen bg-[#F6F7F4] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#E4E7E2] rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#17201B]">
                খাতা থেকে সরানো হয়েছে
              </h1>
              <p className="text-sm text-[#526058]">
                এই খাতায় আপনার প্রবেশাধিকার আর নেই
              </p>
            </div>
          </div>

          <p className="text-sm text-[#49574F] leading-relaxed">
            অ্যাডমিন আপনাকে এই খাতার সদস্য তালিকা থেকে সরিয়ে দিয়েছেন। আপনি চাইলে
            নতুন জয়েন কোড দিয়ে অন্য খাতায় যোগ দিতে পারেন অথবা নিজের নতুন খাতা
            খুলতে পারেন।
          </p>

          {errorText && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
              {errorText}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleLeaveRemovedHousehold}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#156F4B] text-white font-semibold text-sm hover:bg-[#115A3C] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
            >
              {busy ? 'অপেক্ষা করুন...' : 'নতুন খাতা খুলুন বা কোড দিন'}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => signOut(auth)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D4DBD5] bg-white text-[#17201B] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#F6F7F4] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              অন্য Google অ্যাকাউন্টে লগইন করুন
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed-in user with NO household yet -> Ask: "Enter join code or create your own"
  if (user && !hasHouseholdPointer) {
    return (
      <div className="min-h-screen bg-[#F6F7F4] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#E4E7E2] rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#156F4B]">
                স্বাগতম · {user.displayName || user.email}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#17201B] mt-0.5">
                খাতা শুরু করুন
              </h1>
              <p className="text-sm text-[#526058] mt-1">
                পারিবারিক খাতায় যোগ দিতে ৬ সংখ্যার জয়েন কোড দিন, অথবা নিজের
                নতুন খাতা খুলুন।
              </p>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              title="লগআউট"
              aria-label="লগআউট"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#5E6D64] hover:bg-[#F1F3EF] cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {errorText && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 leading-relaxed"
            >
              {errorText}
            </div>
          )}

          {mode === 'choose' && (
            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setErrorText('');
                  setMode('join');
                }}
                className="w-full p-4 rounded-2xl border border-[#CED7D0] bg-white hover:bg-[#F8FAF7] text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-[#EAF4EF] text-[#156F4B] flex items-center justify-center shrink-0">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-base text-[#17201B]">
                      জয়েন কোড দিয়ে যোগ দিন
                    </div>
                    <div className="text-xs text-[#5E6D64]">
                      অ্যাডমিনের দেওয়া ৬ সংখ্যার কোড থাকলে
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#5E6D64] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setErrorText('');
                  setMode('create');
                }}
                className="w-full p-4 rounded-2xl border border-[#156F4B] bg-[#156F4B] hover:bg-[#115A3C] text-white text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
                    <BookPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-base">
                      নিজের নতুন খাতা খুলুন
                    </div>
                    <div className="text-xs text-white/85">
                      আপনি এই খাতার অ্যাডমিন হবেন
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-white shrink-0" />
              </button>
            </div>
          )}

          {mode === 'join' && (
            <form onSubmit={handleJoinHousehold} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="join-code-input"
                  className="block text-sm font-semibold text-[#17201B]"
                >
                  ৬ সংখ্যার জয়েন কোড
                </label>
                <input
                  id="join-code-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="যেমন: ৪৮২৯১৫"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value)}
                  className="w-full min-h-[52px] px-4 py-2.5 rounded-xl border border-[#CED7D0] bg-white text-2xl font-bold tracking-[0.25em] text-center text-[#17201B] placeholder:text-base placeholder:tracking-normal placeholder:font-normal placeholder:text-[#96A39B] focus:outline-none focus:border-[#156F4B] focus:ring-2 focus:ring-[#156F4B]/15 tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMode('choose');
                    setErrorText('');
                  }}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4DBD5] bg-white text-[#17201B] font-semibold text-sm hover:bg-[#F6F7F4] cursor-pointer"
                >
                  পেছনে যান
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#156F4B] text-white font-semibold text-sm hover:bg-[#115A3C] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'যোগ হচ্ছে...' : 'খাতায় যোগ দিন'}
                </button>
              </div>
            </form>
          )}

          {mode === 'create' && (
            <form onSubmit={handleCreateHousehold} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="household-name-input"
                  className="block text-sm font-semibold text-[#17201B]"
                >
                  আপনার খামার বা খাতার নাম
                </label>
                <input
                  id="household-name-input"
                  type="text"
                  maxLength={80}
                  required
                  placeholder="যেমন: রহিম ডেইরি খাতা"
                  value={householdNameInput}
                  onChange={(e) => setHouseholdNameInput(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#CED7D0] bg-white text-base text-[#17201B] focus:outline-none focus:border-[#156F4B] focus:ring-2 focus:ring-[#156F4B]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMode('choose');
                    setErrorText('');
                  }}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4DBD5] bg-white text-[#17201B] font-semibold text-sm hover:bg-[#F6F7F4] cursor-pointer"
                >
                  পেছনে যান
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#156F4B] text-white font-semibold text-sm hover:bg-[#115A3C] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'তৈরি হচ্ছে...' : 'খাতা তৈরি করুন'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Unauthenticated -> Google Sign-In
  return (
    <div className="min-h-screen bg-[#F6F7F4] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#E4E7E2] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#156F4B]">
            <span>দুধের খাতা</span>
            <span aria-hidden="true">·</span>
            <span>পারিবারিক হিসাব</span>
          </div>
          <h1 className="text-2xl font-bold text-[#17201B]">
            Google অ্যাকাউন্ট দিয়ে লগইন
          </h1>
          <p className="text-sm text-[#526058] leading-relaxed">
            একবার লগইন করলে ফোন বন্ধ বা অ্যাপ রিস্টার্ট হলেও লগইন থাকবে। ফোন
            বদলালে বা অ্যাপ আনইনস্টল করলেও একই Google অ্যাকাউন্টে ঢুকলেই সব হিসাব
            ফিরে পাবেন।
          </p>
        </div>

        {errorText && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 leading-relaxed"
          >
            {errorText}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleSignIn}
          className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-[#156F4B] text-white font-semibold text-base inline-flex items-center justify-center gap-3 hover:bg-[#115A3C] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
        >
          <svg
            className="w-5 h-5 shrink-0"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              fill="#FFFFFF"
              d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.24-.92 2.29-1.97 2.99v2.48h3.18c1.86-1.71 2.94-4.23 2.94-7.21 0-.65-.06-1.28-.25-1.24z"
            />
            <path
              fill="#D9EFE4"
              d="M12.18 21c2.66 0 4.89-.88 6.52-2.39l-3.18-2.48c-.88.59-2.01.94-3.34.94-2.57 0-4.75-1.73-5.53-4.07H3.36v2.56C4.98 18.78 8.32 21 12.18 21z"
            />
            <path
              fill="#BCE3CE"
              d="M6.65 13c-.2-.59-.31-1.22-.31-1.88s.11-1.29.31-1.88V6.68H3.36A9.77 9.77 0 0 0 2.3 11.12c0 1.59.38 3.09 1.06 4.44L6.65 13z"
            />
            <path
              fill="#FFFFFF"
              d="M12.18 5.18c1.45 0 2.75.5 3.77 1.47l2.83-2.83C17.06 2.23 14.84 1.25 12.18 1.25 8.32 1.25 4.98 3.47 3.36 6.68l3.29 2.56c.78-2.34 2.96-4.06 5.53-4.06z"
            />
          </svg>
          <span>{busy ? 'লগইন হচ্ছে...' : 'Google দিয়ে লগইন করুন'}</span>
        </button>
      </div>
    </div>
  );
};
