import React from 'react';

interface CustomerAvatarProps {
  name: string;
  photoDataUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const CustomerAvatar: React.FC<CustomerAvatarProps> = ({
  name,
  photoDataUrl,
  size = 'md',
}) => {
  const sizeClass =
    size === 'lg'
      ? 'w-16 h-16 text-2xl rounded-2xl'
      : size === 'sm'
      ? 'w-10 h-10 text-base rounded-xl'
      : 'w-12 h-12 text-lg rounded-xl';

  const initial = (name.trim().charAt(0) || 'ক').toUpperCase();

  if (photoDataUrl) {
    return (
      <img
        src={photoDataUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${sizeClass} object-cover border border-[#E4E7E2] bg-[#F1F3EF] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} bg-[#EAF4EF] text-[#156F4B] font-bold flex items-center justify-center border border-[#D4E6DC] shrink-0`}
      aria-hidden="true"
    >
      {initial}
    </div>
  );
};
