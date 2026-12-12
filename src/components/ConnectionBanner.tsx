import React from 'react';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { toBnDigits } from '../utils/bn';

interface ConnectionBannerProps {
  isOnline: boolean;
  hasPendingWrites: boolean;
  pendingCodeCount: number;
}

export const ConnectionBanner: React.FC<ConnectionBannerProps> = ({
  isOnline,
  hasPendingWrites,
  pendingCodeCount,
}) => {
  if (!isOnline) {
    return (
      <div
        className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 whitespace-nowrap"
        title="ইন্টারনেট নেই। সব হিসাব ফোনে সেভ হচ্ছে, নেট এলে আপনা-আপনি সিঙ্ক হবে।"
      >
        <CloudOff className="w-3.5 h-3.5 shrink-0" />
        <span>অফলাইন · ফোনে সেভ</span>
      </div>
    );
  }

  if (hasPendingWrites || pendingCodeCount > 0) {
    return (
      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#156F4B] whitespace-nowrap">
        <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" />
        <span>
          সিঙ্ক হচ্ছে
          {pendingCodeCount > 0 ? ` (${toBnDigits(pendingCodeCount)})` : '...'}
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4D5D54] whitespace-nowrap">
      <Cloud className="w-3.5 h-3.5 text-[#156F4B] shrink-0" />
      <span>অনলাইন</span>
    </div>
  );
};
