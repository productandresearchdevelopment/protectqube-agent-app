import React from "react";

interface AIPreventiveLogoProps {
  className?: string;
  size?: number;
}

/**
 * ProtectQube AIOPS — Precision Folded Triangle-Shield (Concept 4B)
 * Built with an exact mirror-symmetric outer rounded-triangle clipPath
 * and 180-degree symmetric folded two-tone ProtectQube Orange planes
 * surrounding a crisp negative-space pulse cutout.
 */
export const AIPreventiveLogo: React.FC<AIPreventiveLogoProps> = ({
  className = "size-8",
}) => {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="ProtectQube Logo"
    >
      <defs>
        {/* Exact mirror-symmetric rounded downward triangle-shield (axis x = 16) */}
        <clipPath id="pqShieldClip">
          <path d="M16 3.2C20.8 3.2 25.1 4.2 27.3 5.8C29.0 7.0 29.5 9.1 28.8 11.4C27.2 16.6 22.5 24.4 18.4 27.9C17.0 29.1 15.0 29.1 13.6 27.9C9.5 24.4 4.8 16.6 3.2 11.4C2.5 9.1 3.0 7.0 4.7 5.8C6.9 4.2 11.2 3.2 16 3.2Z" />
        </clipPath>

        {/* Deep ProtectQube Orange */}
        <linearGradient
          id="pqOrangeDeep"
          x1="3"
          y1="4"
          x2="28"
          y2="29"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ff7a59" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>

        {/* Soft Warm Peach Fold */}
        <linearGradient
          id="pqOrangeLight"
          x1="6"
          y1="3"
          x2="29"
          y2="27"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#fed7aa" />
          <stop offset="100%" stopColor="#fdba74" />
        </linearGradient>

        {/* Negative-space center cutout mask (leaves true transparent center on both Light & Dark mode) */}
        <mask id="pqCenterCutout">
          <rect width="32" height="32" fill="white" />
          <path
            d="M15.8 8.4C16.7 7.2 18.0 7.8 18.0 9.3V13.4C18.0 14.3 18.7 15.0 19.6 15.0H21.2C22.4 15.0 23.0 16.3 22.3 17.3L16.2 23.6C15.3 24.8 14.0 24.2 14.0 22.7V18.6C14.0 17.7 13.3 17.0 12.4 17.0H10.8C9.6 17.0 9.0 15.7 9.7 14.7L15.8 8.4Z"
            fill="black"
          />
        </mask>
      </defs>

      <g clipPath="url(#pqShieldClip)" mask="url(#pqCenterCutout)">
        {/* Base Deep Orange Shield */}
        <rect width="32" height="32" fill="url(#pqOrangeDeep)" />

        {/* Top-Right Symmetrical Folded Plane */}
        <path
          d="M15.8 2.0C17.2 2.4 18.0 3.7 18.0 5.4V13.4C18.0 14.3 18.7 15.0 19.6 15.0H26.4C28.0 15.0 29.2 15.8 29.6 17.2L31.0 2.0H15.8Z"
          fill="url(#pqOrangeLight)"
        />

        {/* Bottom-Left Symmetrical Folded Plane (180-deg balanced counterpart) */}
        <path
          d="M2.0 14.8C2.6 16.2 3.8 17.0 5.4 17.0H12.4C13.3 17.0 14.0 17.7 14.0 18.6V26.4C14.0 28.0 14.8 29.2 16.2 29.8L1.0 31.0L2.0 14.8Z"
          fill="url(#pqOrangeLight)"
        />
      </g>
    </svg>
  );
};
