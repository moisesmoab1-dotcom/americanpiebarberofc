import React from 'react';

export type Icon3DType =
  | 'corte'
  | 'barba'
  | 'combo'
  | 'pigmentacao'
  | 'botox'
  | 'degrade'
  | 'location'
  | 'whatsapp'
  | 'instagram'
  | 'promo';

interface Icon3DProps {
  type: Icon3DType;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const Icon3D: React.FC<Icon3DProps> = ({
  type,
  size = 'md',
  className = '',
}) => {
  const sizeClasses = {
    sm: 'w-11 h-11',
    md: 'w-14 h-14',
    lg: 'w-16 h-16',
  }[size];

  const isWhatsapp = type === 'whatsapp';
  const isInstagram = type === 'instagram';

  const baseBg = isWhatsapp
    ? 'from-emerald-500/25 via-emerald-900/40 to-[#071410] border-emerald-400/40 shadow-[0_10px_24px_rgba(16,185,129,0.28)]'
    : isInstagram
      ? 'from-blue-500/25 via-indigo-900/40 to-[#090D18] border-sky-400/40 shadow-[0_10px_24px_rgba(56,189,248,0.28)]'
      : 'from-blue-500/25 via-[#0F1B33] to-[#070B14] border-sky-400/35 shadow-[0_10px_24px_rgba(37,99,235,0.3)]';

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-2xl bg-gradient-to-br border ${baseBg} ${sizeClasses} shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5 ${className}`}
      style={{
        boxShadow:
          'inset 0 1px 1px rgba(255,255,255,0.28), inset 0 -4px 10px rgba(0,0,0,0.65), 0 10px 22px rgba(0, 122, 255, 0.25)',
      }}
      aria-hidden="true"
    >
      {/* Top glossy bevel */}
      <div className="pointer-events-none absolute inset-x-1.5 top-1 h-2 rounded-t-xl bg-gradient-to-b from-white/25 to-transparent" />

      <svg
        viewBox="0 0 48 48"
        fill="none"
        className="w-[62%] h-[62%] drop-shadow-[0_4px_6px_rgba(0,0,0,0.75)]"
      >
        <defs>
          <linearGradient id={`chrome-${type}`} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="50%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id={`electric-${type}`} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7DD3FC" />
            <stop offset="50%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
          <linearGradient id={`amber-${type}`} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <linearGradient id={`emerald-${type}`} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6EE7B7" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>

        {type === 'corte' && (
          <g>
            {/* 3D Scissors */}
            <path
              d="M15 35C18.3137 35 21 32.3137 21 29C21 25.6863 18.3137 23 15 23C11.6863 23 9 25.6863 9 29C9 32.3137 11.6863 35 15 35Z"
              stroke={`url(#electric-${type})`}
              strokeWidth="3.5"
            />
            <path
              d="M33 35C36.3137 35 39 32.3137 39 29C39 25.6863 36.3137 23 33 23C29.6863 23 27 25.6863 27 29C27 32.3137 29.6863 35 33 35Z"
              stroke={`url(#electric-${type})`}
              strokeWidth="3.5"
            />
            <path
              d="M19 25L35 9"
              stroke={`url(#chrome-${type})`}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M29 25L13 9"
              stroke={`url(#chrome-${type})`}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="24" cy="20" r="2.2" fill="#38BDF8" />
          </g>
        )}

        {type === 'barba' && (
          <g>
            {/* 3D Straight Razor */}
            <rect
              x="9"
              y="26"
              width="28"
              height="9"
              rx="4.5"
              transform="rotate(-22 9 26)"
              fill={`url(#electric-${type})`}
              stroke="#7DD3FC"
              strokeWidth="1.5"
            />
            <path
              d="M15 26L34 11L39 16L22 29L15 26Z"
              fill={`url(#chrome-${type})`}
              stroke="#E2E8F0"
              strokeWidth="1.2"
            />
            <circle cx="14" cy="29" r="2.3" fill="#F8FAFC" />
          </g>
        )}

        {type === 'combo' && (
          <g>
            {/* Shield + Clippers/Blade */}
            <path
              d="M24 6L39 12V23C39 32.5 32.6 39.8 24 42C15.4 39.8 9 32.5 9 23V12L24 6Z"
              fill={`url(#electric-${type})`}
              stroke="#7DD3FC"
              strokeWidth="1.8"
            />
            <path
              d="M17 30L31 16M31 30L17 16"
              stroke={`url(#chrome-${type})`}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle cx="24" cy="23" r="2.5" fill="#F8FAFC" />
          </g>
        )}

        {type === 'pigmentacao' && (
          <g>
            {/* Precision Brush + Ink Drop */}
            <path
              d="M28 8L38 18L21 35L11 25L28 8Z"
              fill={`url(#chrome-${type})`}
              stroke="#E2E8F0"
              strokeWidth="1.4"
            />
            <path
              d="M11 25L8 37L20 34L11 25Z"
              fill={`url(#electric-${type})`}
              stroke="#7DD3FC"
              strokeWidth="1.4"
            />
            <path
              d="M35 28C35 28 40 33.5 40 36.5C40 39.2 37.8 41.5 35 41.5C32.2 41.5 30 39.2 30 36.5C30 33.5 35 28 35 28Z"
              fill="#38BDF8"
            />
          </g>
        )}

        {type === 'botox' && (
          <g>
            {/* Serum Bottle + Spark */}
            <rect
              x="16"
              y="16"
              width="16"
              height="24"
              rx="4"
              fill={`url(#electric-${type})`}
              stroke="#7DD3FC"
              strokeWidth="1.8"
            />
            <rect x="20" y="9" width="8" height="7" rx="1.5" fill={`url(#chrome-${type})`} />
            <rect x="19" y="23" width="10" height="8" rx="2" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.2" />
            <path d="M24 24.5V29.5M21.5 27H26.5" stroke="#7DD3FC" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {type === 'degrade' && (
          <g>
            {/* Precision Clipper */}
            <rect
              x="15"
              y="14"
              width="18"
              height="25"
              rx="5"
              fill={`url(#electric-${type})`}
              stroke="#7DD3FC"
              strokeWidth="1.8"
            />
            <path
              d="M16 14H32L30 8H18L16 14Z"
              fill={`url(#chrome-${type})`}
              stroke="#F8FAFC"
              strokeWidth="1.2"
            />
            <path d="M20 8V11M24 8V11M28 8V11" stroke="#0F172A" strokeWidth="1.6" strokeLinecap="round" />
            <rect x="21" y="21" width="6" height="9" rx="3" fill="#0B1220" stroke="#7DD3FC" strokeWidth="1.2" />
          </g>
        )}

        {type === 'location' && (
          <g>
            <path
              d="M24 6C16.82 6 11 11.82 11 19C11 28.75 24 42 24 42C24 42 37 28.75 37 19C37 11.82 31.18 6 24 6Z"
              fill={`url(#electric-${type})`}
              stroke="#7DD3FC"
              strokeWidth="2"
            />
            <circle cx="24" cy="19" r="5.5" fill={`url(#chrome-${type})`} />
          </g>
        )}

        {type === 'whatsapp' && (
          <g>
            <path
              d="M24 7C14.61 7 7 14.2 7 23.1C7 26.5 8.1 29.7 10 32.3L8.2 39.8L16 37.9C18.4 39 21.1 39.6 24 39.6C33.39 39.6 41 32.4 41 23.5C41 14.6 33.39 7 24 7Z"
              fill={`url(#emerald-${type})`}
              stroke="#A7F3D0"
              strokeWidth="1.8"
            />
            <path
              d="M18.5 17.5C18 17.5 17.2 17.7 16.8 18.2C16.3 18.8 15.5 19.7 15.5 21.4C15.5 23.1 16.8 25.1 18.7 27C20.6 28.9 22.9 30.2 25.3 30.8C27.2 31.3 28.3 30.6 29 29.9C29.6 29.3 29.9 28.5 29.9 28C29.9 27.6 29.5 27.3 28.8 26.9L26.9 26C26.4 25.8 26 25.9 25.7 26.3L24.8 27.3C24.5 27.6 24.1 27.6 23.7 27.4C22.4 26.8 21.1 25.5 20.5 24.2C20.3 23.8 20.4 23.4 20.7 23.1L21.5 22.2C21.8 21.9 21.9 21.4 21.7 21L20.8 18.8C20.5 18 19.8 17.5 18.5 17.5Z"
              fill="#FFFFFF"
            />
          </g>
        )}

        {type === 'instagram' && (
          <g>
            <rect
              x="9"
              y="9"
              width="30"
              height="30"
              rx="8.5"
              fill={`url(#electric-${type})`}
              stroke="#7DD3FC"
              strokeWidth="2"
            />
            <circle cx="24" cy="24" r="6.5" stroke="#FFFFFF" strokeWidth="3" />
            <circle cx="32.5" cy="15.5" r="2" fill="#FFFFFF" />
          </g>
        )}

        {type === 'promo' && (
          <g>
            <path
              d="M24 6L29.2 16.5L40.8 18.2L32.4 26.4L34.4 38L24 32.5L13.6 38L15.6 26.4L7.2 18.2L18.8 16.5L24 6Z"
              fill={`url(#amber-${type})`}
              stroke="#FEF08A"
              strokeWidth="1.8"
            />
            <circle cx="24" cy="23" r="4.5" fill="#0F172A" stroke="#FDE68A" strokeWidth="1.5" />
          </g>
        )}
      </svg>
    </div>
  );
};
