interface LogoProps {
  /** Kích thước (px) của logo. */
  size?: number;
}

/**
 * Logo MathGPT: nền bo tròn chuyển sắc xanh dương,
 * hình dấu căn (√) tượng trưng cho Toán học.
 */
export default function Logo({ size = 40 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="Logo MathGPT"
    >
      <defs>
        <linearGradient id="mathgpt-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#mathgpt-logo-bg)" />
      <path
        d="M11 27 L17 27 L21 35 L29 13 L38 13"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
