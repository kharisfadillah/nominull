import React from 'react';

interface BrandMarkProps {
  size?: number;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 30 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="NomiNull Mark"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <rect width="64" height="64" fill="#090B0E" />
      <rect x="2" y="2" width="60" height="60" stroke="#282E3A" strokeWidth="2" />
      <path d="M2 12V2H12" stroke="#C8F135" strokeWidth="2.5" />
      <path d="M62 52V62H52" stroke="#C8F135" strokeWidth="2.5" />
      <rect x="16" y="16" width="7" height="32" fill="#F2F4F8" />
      <rect x="41" y="16" width="7" height="32" fill="#F2F4F8" />
      <path d="M16 16H24.5L48 48H39.5L16 16Z" fill="#C8F135" />
      <circle cx="32" cy="32" r="5" fill="#090B0E" stroke="#C8F135" strokeWidth="2.5" />
    </svg>
  );
};
