import React from 'react';
import { Box } from '@mui/material';

export default function BrandLogo({ size = 40 }) {
  return (
    <Box
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="smGold" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#d4a23a" />
            <stop offset="100%" stopColor="#9c6f19" />
          </linearGradient>
          <linearGradient id="smGreen" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#16a34a" />
            <stop offset="100%" stopColor="#0f6b4b" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="#ffffff" stroke="url(#smGold)" strokeWidth="3" />
        <circle cx="32" cy="32" r="26" fill="#f0fdf4" stroke="#bbf7d0" strokeWidth="1" />
        {/* Medical Cross */}
        <path
          d="M26 14H38V26H50V38H38V50H26V38H14V26H26V14Z"
          fill="url(#smGreen)"
        />
        {/* Subtle Gold Caduceus / Center Staff */}
        <line x1="32" y1="18" x2="32" y2="46" stroke="#fef3c7" strokeWidth="2.2" strokeLinecap="round" />
        <path
          d="M27 25C27 22 37 22 37 26C37 30 27 30 27 34C27 38 37 38 37 41"
          stroke="#fde68a"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="32" cy="18" r="2.2" fill="#fde68a" />
      </svg>
    </Box>
  );
}
