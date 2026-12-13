import React, { useId } from 'react';

export type OrbSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type OrbTheme = 'aurora' | 'companion';
export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface ApnaOrbProps {
  size?: OrbSize;
  theme?: OrbTheme;
  state?: OrbState;
  audioLevel?: number;
  className?: string;
}

const SIZE_MAP: Record<OrbSize, string> = {
  xs: 'w-8 h-8',
  sm: 'w-10 h-10',
  md: 'w-16 h-16',
  lg: 'w-28 h-28',
  xl: 'w-40 h-40 sm:w-48 sm:h-48',
};

export const ApnaLogoMark: React.FC<{
  className?: string;
  theme?: OrbTheme;
}> = ({ className = 'w-6 h-6', theme = 'aurora' }) => {
  const gradId = useId();
  const c1 = theme === 'companion' ? '#ec4899' : '#6366f1';
  const c2 = theme === 'companion' ? '#a855f7' : '#38bdf8';
  const c3 = theme === 'companion' ? '#f43f5e' : '#a855f7';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={c1} />
          <stop offset="50%" stopColor={c2} />
          <stop offset="100%" stopColor={c3} />
        </linearGradient>
      </defs>
      <circle
        cx="32"
        cy="32"
        r="26"
        stroke={`url(#${gradId})`}
        strokeWidth="2.5"
        strokeDasharray="110 26"
        strokeLinecap="round"
      />
      <circle
        cx="32"
        cy="32"
        r="17"
        stroke={`url(#${gradId})`}
        strokeWidth="2"
        strokeOpacity="0.65"
        strokeDasharray="48 18"
        strokeLinecap="round"
      />
      <path
        d="M32 14C34.2 24.4 39.6 29.8 50 32C39.6 34.2 34.2 39.6 32 50C29.8 39.6 24.4 34.2 14 32C24.4 29.8 29.8 24.4 32 14Z"
        fill={`url(#${gradId})`}
      />
      <circle cx="32" cy="32" r="4" fill="#ffffff" fillOpacity="0.92" />
    </svg>
  );
};

export const ApnaOrb: React.FC<ApnaOrbProps> = ({
  size = 'lg',
  theme = 'aurora',
  state = 'idle',
  audioLevel = 0,
  className = '',
}) => {
  const reactScale = state === 'speaking' || state === 'listening' ? 1 + audioLevel * 0.14 : 1;
  const haloOpacity =
    state === 'speaking'
      ? Math.min(1, 0.55 + audioLevel * 0.45)
      : state === 'listening'
      ? 0.85
      : state === 'thinking'
      ? 0.78
      : 0.6;

  const isCompanion = theme === 'companion';
  const showRings = size === 'md' || size === 'lg' || size === 'xl';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${SIZE_MAP[size]} ${className}`}
      aria-label="Apna AI animated glowing emblem"
    >
      {/* Outer Ambient Halo */}
      <div
        aria-hidden="true"
        className={`absolute -inset-4 rounded-full blur-2xl transition-transform duration-150 will-change-transform animate-orb-halo ${
          isCompanion
            ? 'bg-gradient-to-tr from-rose-500/45 via-fuchsia-500/40 to-indigo-500/40'
            : 'bg-gradient-to-tr from-indigo-500/45 via-cyan-400/35 to-purple-500/45'
        }`}
        style={{
          transform: `scale(${reactScale})`,
          opacity: haloOpacity,
        }}
      />

      {/* Orbital Ring 1 */}
      {showRings && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 rounded-full border border-dashed animate-orb-spin ${
            isCompanion
              ? 'border-pink-400/50 dark:border-pink-400/45'
              : 'border-cyan-400/50 dark:border-cyan-300/40'
          }`}
        />
      )}

      {/* Orbital Ring 2 */}
      {showRings && (
        <div
          aria-hidden="true"
          className={`absolute inset-[9%] rounded-full border animate-orb-spin-reverse ${
            isCompanion
              ? 'border-purple-400/45 dark:border-purple-300/40'
              : 'border-indigo-400/45 dark:border-indigo-300/40'
          }`}
        />
      )}

      {/* Luminous Core Sphere */}
      <div
        className={`relative w-[76%] h-[76%] rounded-full p-[2px] transition-transform duration-100 will-change-transform animate-orb-breathe ${
          isCompanion
            ? 'bg-gradient-to-br from-rose-500 via-fuchsia-500 to-indigo-600 shadow-[0_0_32px_rgba(236,72,153,0.45)]'
            : 'bg-gradient-to-br from-indigo-500 via-cyan-400 to-purple-600 shadow-[0_0_32px_rgba(99,102,241,0.45)]'
        }`}
        style={{
          transform: `scale(${reactScale})`,
        }}
      >
        <div className="w-full h-full rounded-full bg-white/95 dark:bg-[#0d111d] flex items-center justify-center relative overflow-hidden">
          <div
            aria-hidden="true"
            className={`absolute inset-0 opacity-25 dark:opacity-35 ${
              isCompanion
                ? 'bg-[radial-gradient(circle_at_30%_30%,#ec4899,transparent_65%)]'
                : 'bg-[radial-gradient(circle_at_30%_30%,#38bdf8,transparent_65%)]'
            }`}
          />
          <ApnaLogoMark
            theme={theme}
            className={
              size === 'xs'
                ? 'w-4 h-4 relative z-10'
                : size === 'sm'
                ? 'w-5 h-5 relative z-10'
                : size === 'md'
                ? 'w-8 h-8 relative z-10'
                : size === 'lg'
                ? 'w-14 h-14 relative z-10'
                : 'w-20 h-20 sm:w-24 sm:h-24 relative z-10'
            }
          />
        </div>
      </div>
    </div>
  );
};

export const VoiceWaveform: React.FC<{
  active: boolean;
  audioLevel?: number;
  bars?: number;
  theme?: OrbTheme;
  className?: string;
}> = ({
  active,
  audioLevel = 0,
  bars = 16,
  theme = 'aurora',
  className = '',
}) => {
  const weights = Array.from({ length: bars }, (_, idx) => {
    const center = (bars - 1) / 2;
    const dist = Math.abs(idx - center) / Math.max(1, center);
    return 1 - dist * 0.55;
  });

  return (
    <div
      className={`inline-flex items-center justify-center gap-1 h-8 ${className}`}
      aria-label={active ? 'Active voice waveform' : 'Voice waveform'}
    >
      {weights.map((weight, idx) => {
        const dynamicHeight = active
          ? Math.max(20, Math.min(100, Math.round((0.35 + audioLevel * 0.95) * weight * 100)))
          : Math.round(weight * 26);

        return (
          <span
            key={idx}
            className={`w-1 rounded-full transition-all duration-100 origin-center ${
              active ? 'animate-wave-bar' : ''
            } ${
              theme === 'companion'
                ? 'bg-gradient-to-t from-pink-500 to-purple-400'
                : 'bg-gradient-to-t from-indigo-500 via-cyan-400 to-purple-400'
            }`}
            style={{
              height: `${dynamicHeight}%`,
              animationDelay: `${(idx % 6) * 110}ms`,
              opacity: active ? 0.95 : 0.4,
            }}
          />
        );
      })}
    </div>
  );
};
