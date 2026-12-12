import React, { useEffect, useRef, useState } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import { CustomerAvatar } from './CustomerAvatar';
import { resizeImageTo120px } from '../utils/imageResize';
import { normalizeBdPhone, toEnDigits } from '../utils/bn';
import type { Customer } from '../types/ledger';

interface CustomerFormModalProps {
  open: boolean;
  editingCustomer?: Customer | null;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    phone: string;
    photoDataUrl: string;
  }) => Promise<void>;
}

export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  open,
  editingCustomer,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [errorText, setErrorText] = useState('');
  const [busy, setBusy] = useState(false);
  const [resizing, setResizing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setName(editingCustomer?.name ?? '');
      setPhone(editingCustomer?.phone ?? '');
      setPhotoDataUrl(editingCustomer?.photoDataUrl ?? '');
      setErrorText('');
      setBusy(false);
    }
  }, [open, editingCustomer]);

  if (!open) return null;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorText('');
    setResizing(true);
    try {
      const resized = await resizeImageTo120px(file);
      setPhotoDataUrl(resized);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'ছবি ছোট করতে সমস্যা হয়েছে'
      );
    } finally {
      setResizing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorText('ক্রেতার নাম লিখুন।');
      return;
    }

    let cleanPhone = phone.trim();
    if (cleanPhone) {
      const normalized = normalizeBdPhone(cleanPhone);
      cleanPhone = normalized ?? toEnDigits(cleanPhone).slice(0, 20);
    }

    setBusy(true);
    try {
      await onSubmit({
        name: trimmedName,
        phone: cleanPhone,
        photoDataUrl,
      });
      onClose();
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'সেভ করতে সমস্যা হয়েছে।'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-form-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E7E2] p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="w-10 h-1 bg-[#D6DDD7] rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="customer-form-title"
              className="text-xl font-bold text-[#17201B]"
            >
              {editingCustomer ? 'ক্রেতার তথ্য পরিবর্তন' : 'নতুন ক্রেতা যোগ করুন'}
            </h2>
            {!editingCustomer && (
              <p className="text-xs text-[#5E6D64] mt-0.5">
                ৪ সংখ্যার কোড নম্বর (যেমন ০০০১) আপনা-আপনি তৈরি হবে
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="বন্ধ করুন"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#5E6D64] hover:bg-[#F1F3EF] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorText && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
          >
            {errorText}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-4">
            <CustomerAvatar
              name={name || 'ক'}
              photoDataUrl={photoDataUrl}
              size="lg"
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                className="hidden"
                id="customer-photo-input"
              />
              <label
                htmlFor="customer-photo-input"
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#CED7D0] bg-white text-sm font-semibold text-[#17201B] inline-flex items-center gap-2 hover:bg-[#F6F7F4] cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#156F4B]" />
                {resizing ? 'ছোট করা হচ্ছে...' : photoDataUrl ? 'ছবি বদলান' : 'ছবি দিন (ঐচ্ছিক)'}
              </label>
              {photoDataUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl('')}
                  className="min-h-[42px] px-3 py-2 rounded-xl text-sm font-medium text-red-700 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  বাদ দিন
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="cust-name"
              className="block text-sm font-semibold text-[#17201B]"
            >
              ক্রেতার নাম *
            </label>
            <input
              id="cust-name"
              type="text"
              required
              maxLength={80}
              placeholder="যেমন: হাজী আব্দুল করিম"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#CED7D0] bg-white text-base text-[#17201B] placeholder:text-[#96A39B] focus:outline-none focus:border-[#156F4B] focus:ring-2 focus:ring-[#156F4B]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="cust-phone"
              className="block text-sm font-semibold text-[#17201B]"
            >
              মোবাইল নম্বর (ঐচ্ছিক)
            </label>
            <input
              id="cust-phone"
              type="tel"
              inputMode="tel"
              maxLength={20}
              placeholder="০১৭১১-০০০০০০"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#CED7D0] bg-white text-base text-[#17201B] placeholder:text-[#96A39B] focus:outline-none focus:border-[#156F4B] focus:ring-2 focus:ring-[#156F4B]/15"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4DBD5] bg-white text-[#17201B] font-semibold text-sm hover:bg-[#F6F7F4] cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={busy || resizing}
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#156F4B] text-white font-semibold text-sm hover:bg-[#115A3C] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'সেভ হচ্ছে...' : editingCustomer ? 'আপডেট করুন' : 'ক্রেতা সেভ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
