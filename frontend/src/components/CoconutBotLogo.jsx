export default function CoconutBotLogo({ className = 'w-8 h-8' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Cute green palm sprout on top */}
      <path
        d="M32 16C30 9 23 5 18 7C21 11 26 14 31 16Z"
        fill="#10B981"
      />
      <path
        d="M32 16C35 8 42 5 47 7C43 11 38 14 33 16Z"
        fill="#34D399"
      />
      <path
        d="M32 16C32 10 33 5 32 3"
        stroke="#059669"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Tiny tropical blossom */}
      <circle cx="43" cy="14" r="3.2" fill="#FB7185" />
      <circle cx="43" cy="14" r="1.2" fill="#FEF08A" />

      {/* Coconut shell body */}
      <circle cx="32" cy="37" r="21" fill="#6D442B" />
      <path
        d="M15 26C19 19 25 16 32 16C42 16 50 23 52 33C49 23 41 18 32 18C24 18 18 22 15 26Z"
        fill="#8C5B3C"
      />

      {/* Soft cream anime face patch */}
      <ellipse cx="32" cy="39" rx="15.5" ry="13.5" fill="#FFF8EC" />

      {/* Big anime eyes */}
      <ellipse cx="25.5" cy="38" rx="3.1" ry="3.8" fill="#1C1917" />
      <ellipse cx="38.5" cy="38" rx="3.1" ry="3.8" fill="#1C1917" />
      {/* Eye catchlights */}
      <circle cx="24.5" cy="36.6" r="1.2" fill="#FFFFFF" />
      <circle cx="26.5" cy="39.4" r="0.6" fill="#FFFFFF" />
      <circle cx="37.5" cy="36.6" r="1.2" fill="#FFFFFF" />
      <circle cx="39.5" cy="39.4" r="0.6" fill="#FFFFFF" />

      {/* Rosy anime cheeks */}
      <ellipse cx="20.5" cy="42.5" rx="2.6" ry="1.4" fill="#FDA4AF" opacity="0.85" />
      <ellipse cx="43.5" cy="42.5" rx="2.6" ry="1.4" fill="#FDA4AF" opacity="0.85" />

      {/* Cute kawaii smile */}
      <path
        d="M29.5 42.5C30.3 44 33.7 44 34.5 42.5"
        stroke="#451A03"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
