export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="AI Assistant logo"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="logo-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#logo-grad)" />
      <rect x="14" y="16" width="36" height="24" rx="7" fill="#ffffff" fillOpacity="0.95" />
      <polygon points="24,38 24,47 34,38" fill="#ffffff" fillOpacity="0.95" />
      <circle cx="24" cy="28" r="2.6" fill="#7c3aed" />
      <circle cx="32" cy="28" r="2.6" fill="#7c3aed" />
      <circle cx="40" cy="28" r="2.6" fill="#0891b2" />
      <path
        d="M47 8l1.5 4 4 1.5-4 1.5L47 19l-1.5-4-4-1.5 4-1.5z"
        fill="#ffffff"
      />
    </svg>
  );
}
