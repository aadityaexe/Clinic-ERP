import React from 'react';
import { cn } from '@/utils/cn';

export interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 96"
      fill="none"
      aria-hidden="true"
      className={cn('h-7 w-auto shrink-0', className)}
    >
      <defs>
        <linearGradient id="brandNmLeft" x1="18" y1="86" x2="46" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#052e20" />
          <stop offset="55%" stopColor="#0b5539" />
          <stop offset="100%" stopColor="#063523" />
        </linearGradient>
        <linearGradient id="brandNmRight" x1="72" y1="12" x2="108" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0d4f36" />
          <stop offset="100%" stopColor="#042419" />
        </linearGradient>
        <linearGradient id="brandNmDiag" x1="34" y1="14" x2="92" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#083d2a" />
          <stop offset="46%" stopColor="#073123" />
          <stop offset="68%" stopColor="#4e38d6" />
          <stop offset="100%" stopColor="#7657f6" />
        </linearGradient>
        <linearGradient id="brandNmInner" x1="32" y1="86" x2="54" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#042318" />
          <stop offset="100%" stopColor="#0e5b3e" />
        </linearGradient>
      </defs>

      <path d="M10 86 L34 12 L48 12 L26 86 Z" fill="url(#brandNmLeft)" />
      <path d="M32 86 L46 44 L59 59 L40 86 Z" fill="url(#brandNmInner)" />
      <path d="M62 42 L82 12 Q85 10 90 10 L108 10 L108 86 L94 86 L94 31 L73 56 Z" fill="url(#brandNmRight)" />
      <path d="M34 12 L47 12 Q51 12 54 17 L94 86 L74 86 Q69 86 66 80 Z" fill="url(#brandNmDiag)" />
    </svg>
  );
};
