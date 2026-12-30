import React from "react";
import { DoctorAvatarVariant } from "@/lib/types";

export function NikDarmanLogo({ className = "w-10 h-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="48" height="48" rx="13" fill="#0D9488" />
      <rect
        x="3"
        y="3"
        width="42"
        height="42"
        rx="10"
        stroke="#F0FDFA"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path
        d="M24 11V37M11 24H37"
        stroke="#FFFFFF"
        strokeWidth="5.2"
        strokeLinecap="round"
      />
      <path
        d="M10 28.5H16.5L19.5 21.5L23.5 32.5L27.5 18.5L30.5 28.5H38"
        stroke="#0F172A"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 28.5H16.5L19.5 21.5L23.5 32.5L27.5 18.5L30.5 28.5H38"
        stroke="#99F6E4"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DoctorAvatar({
  variant,
  className = "w-16 h-16",
}: {
  variant: DoctorAvatarVariant;
  className?: string;
}) {
  const isFemale = variant === "female_derm" || variant === "female_eye";
  const hasGlasses =
    variant === "male_cardio" ||
    variant === "female_eye" ||
    variant === "male_lab";
  const hasBeard = variant === "male_dental" || variant === "male_ortho";

  const bgColors: Record<DoctorAvatarVariant, { ring: string; bg: string; tie: string }> = {
    male_dental: { ring: "#CCFBF1", bg: "#F0FDFA", tie: "#0D9488" },
    female_derm: { ring: "#CCFBF1", bg: "#F0FDFA", tie: "#0F766E" },
    male_cardio: { ring: "#E0F2FE", bg: "#F0F9FF", tie: "#0284C7" },
    male_ortho: { ring: "#CCFBF1", bg: "#F0FDFA", tie: "#0D9488" },
    female_eye: { ring: "#E0F2FE", bg: "#F0F9FF", tie: "#0D9488" },
    male_lab: { ring: "#E2E8F0", bg: "#F8FAFC", tie: "#0F766E" },
  };

  const theme = bgColors[variant] ?? bgColors.male_dental;

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="40" cy="40" r="38" fill={theme.bg} stroke={theme.ring} strokeWidth="2.5" />
      <clipPath id={`clip-${variant}`}>
        <circle cx="40" cy="40" r="36.5" />
      </clipPath>
      <g clipPath={`url(#clip-${variant})`}>
        {/* Inner medical scrub / shirt */}
        <path d="M14 78C16 61 26 55 40 55C54 55 64 61 66 78H14Z" fill={theme.tie} />
        {/* White Doctor Lab Coat */}
        <path
          d="M12 79C14 60 24 54 33 54L40 67L47 54C56 54 66 60 68 79H12Z"
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth="1.4"
        />
        {/* Coat Lapels */}
        <path
          d="M33 54L30 65L38 71M47 54L50 65L42 71"
          stroke="#94A3B8"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Stethoscope around neck */}
        <path
          d="M27 55C26 64 29 69 33 71M53 55C54 64 51 69 47 71"
          stroke="#0F172A"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="47" cy="71" r="3.2" fill="#0D9488" stroke="#0F172A" strokeWidth="1.4" />
        {/* Neck */}
        <rect x="35" y="45" width="10" height="12" rx="4" fill="#F3D2B8" />

        {isFemale ? (
          <>
            {/* Modest professional medical headscarf / shawl */}
            <path
              d="M22 34C22 20 29 14 40 14C51 14 58 20 58 34V53C58 55 53 57 47 56L40 52L33 56C27 57 22 55 22 53V34Z"
              fill="#0F172A"
            />
            <path
              d="M27 33C27 24 32 19 40 19C48 19 53 24 53 33C53 42 47 48 40 48C33 48 27 42 27 33Z"
              fill="#F7DCC6"
            />
            {/* Front hair/scarf fold */}
            <path
              d="M26 28C29 20 35 17 40 17C45 17 51 20 54 28C49 23 44 22 40 22C36 22 31 23 26 28Z"
              fill="#0F766E"
            />
          </>
        ) : (
          <>
            {/* Ears */}
            <circle cx="25.5" cy="34" r="3" fill="#EBC3A4" />
            <circle cx="54.5" cy="34" r="3" fill="#EBC3A4" />
            {/* Face */}
            <rect x="26.5" y="18" width="27" height="30" rx="13" fill="#F5D3B8" />
            {/* Hair */}
            <path
              d="M26 29C25.5 20 31 14.5 40 14.5C49 14.5 54.5 20 54 29C52 23.5 47.5 21 40 21C33.5 21 28.5 23.5 26 29Z"
              fill={variant === "male_cardio" ? "#334155" : "#0F172A"}
            />
            {hasBeard && (
              <path
                d="M29 38C29.5 44.5 34 47.5 40 47.5C46 47.5 50.5 44.5 51 38C48.5 41.5 45 43 40 43C35 43 31.5 41.5 29 38Z"
                fill="#1E293B"
                fillOpacity="0.24"
              />
            )}
          </>
        )}

        {/* Eyes & Eyebrows */}
        <circle cx="34.5" cy="32.5" r="1.6" fill="#0F172A" />
        <circle cx="45.5" cy="32.5" r="1.6" fill="#0F172A" />
        <path
          d="M32 29.2C33.5 28.4 35.5 28.4 37 29.2M43 29.2C44.5 28.4 46.5 28.4 48 29.2"
          stroke="#0F172A"
          strokeWidth="1.3"
          strokeLinecap="round"
        />

        {/* Glasses if specialist wears glasses */}
        {hasGlasses && (
          <g stroke="#0F172A" strokeWidth="1.3">
            <rect x="30.5" y="29.8" width="8" height="5.6" rx="2" fill="#FFFFFF" fillOpacity="0.25" />
            <rect x="41.5" y="29.8" width="8" height="5.6" rx="2" fill="#FFFFFF" fillOpacity="0.25" />
            <path d="M38.5 32.5H41.5" />
          </g>
        )}

        {/* Gentle confident smile */}
        <path
          d="M36.5 40.5C38 42.2 42 42.2 43.5 40.5"
          stroke="#9A5B3C"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function HeroMedicalGraphic() {
  return (
    <svg
      viewBox="0 0 460 330"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-auto max-w-[460px] mx-auto select-none"
      aria-hidden="true"
    >
      {/* Background Soft Mint Halo */}
      <rect x="16" y="18" width="428" height="294" rx="28" fill="#F0FDFA" stroke="#CCFBF1" strokeWidth="1.5" />

      {/* Main Clinic Smart Card */}
      <rect
        x="38"
        y="38"
        width="384"
        height="254"
        rx="20"
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth="1.5"
      />

      {/* Top Header Strip inside Card */}
      <rect x="58" y="58" width="128" height="10" rx="5" fill="#0F172A" />
      <rect x="58" y="75" width="86" height="7" rx="3.5" fill="#94A3B8" />
      <rect x="330" y="56" width="72" height="24" rx="12" fill="#F0FDFA" stroke="#99F6E4" />
      <circle cx="388" cy="68" r="4" fill="#0D9488" />
      <rect x="342" y="65" width="38" height="6" rx="3" fill="#0F766E" />

      {/* ECG Heartbeat Visual Panel */}
      <rect
        x="58"
        y="98"
        width="344"
        height="88"
        rx="14"
        fill="#F8FAFC"
        stroke="#E2E8F0"
      />
      {/* Subtle medical grid lines */}
      <path
        d="M58 128H402M58 156H402M126 98V186M196 98V186M266 98V186M336 98V186"
        stroke="#E2E8F0"
        strokeWidth="0.8"
        strokeDasharray="3 3"
      />
      {/* Active ECG Waveform */}
      <path
        d="M74 146H132L146 128L158 162L173 112L188 168L202 136L215 146H278L292 126L305 160L320 115L334 164L348 146H386"
        stroke="#0D9488"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="386" cy="146" r="5" fill="#0D9488" />
      <circle cx="386" cy="146" r="9" stroke="#0D9488" strokeOpacity="0.3" strokeWidth="2" />

      {/* Bottom 3 Mini Medical Modules */}
      {/* Module 1: Calendar Slot */}
      <rect x="58" y="202" width="106" height="70" rx="12" fill="#F0FDFA" stroke="#99F6E4" />
      <rect x="72" y="216" width="38" height="7" rx="3.5" fill="#0F766E" />
      <rect x="72" y="230" width="76" height="9" rx="4.5" fill="#0F172A" />
      <rect x="72" y="248" width="54" height="12" rx="6" fill="#0D9488" />

      {/* Module 2: Electronic Prescription */}
      <rect x="177" y="202" width="106" height="70" rx="12" fill="#F8FAFC" stroke="#E2E8F0" />
      <rect x="191" y="216" width="46" height="7" rx="3.5" fill="#64748B" />
      <rect x="191" y="230" width="78" height="8" rx="4" fill="#0F172A" />
      <rect x="191" y="246" width="60" height="8" rx="4" fill="#CBD5E1" />

      {/* Module 3: Insurance Shield */}
      <rect x="296" y="202" width="106" height="70" rx="12" fill="#F8FAFC" stroke="#E2E8F0" />
      <path
        d="M349 214L365 220V232C365 242 358 250 349 254C340 250 333 242 333 232V220L349 214Z"
        fill="#0D9488"
        fillOpacity="0.15"
        stroke="#0D9488"
        strokeWidth="2"
      />
      <path
        d="M344 233L347.5 236.5L355 229"
        stroke="#0F766E"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AppointmentQrCode({
  code,
  size = 112,
}: {
  code: string;
  size?: number;
}) {
  // Deterministic 15x15 QR-style matrix generated from tracking code
  const gridSize = 15;
  let hash = 2166136261;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinderCell = (r: number, c: number) => {
    const inTopLeft = r < 4 && c < 4;
    const inTopRight = r < 4 && c >= gridSize - 4;
    const inBottomLeft = r >= gridSize - 4 && c < 4;
    return inTopLeft || inTopRight || inBottomLeft;
  };

  const cells: { r: number; c: number }[] = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (isFinderCell(r, c)) continue;
      const bit = ((hash >>> ((r * 7 + c * 13) % 24)) ^ (r * 17 + c * 31)) & 1;
      if (bit === 1) {
        cells.push({ r, c });
      }
    }
  }

  const cellPx = 6;
  const pad = 8;
  const totalView = gridSize * cellPx + pad * 2;

  const renderFinder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect
        x={x}
        y={y}
        width={cellPx * 3.5}
        height={cellPx * 3.5}
        rx="3"
        stroke="#0F172A"
        strokeWidth="2.4"
        fill="#FFFFFF"
      />
      <rect
        x={x + cellPx * 0.9}
        y={y + cellPx * 0.9}
        width={cellPx * 1.7}
        height={cellPx * 1.7}
        rx="1.5"
        fill="#0D9488"
      />
    </g>
  );

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${totalView} ${totalView}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="bg-white rounded-xl border border-slate-200 p-1 shrink-0"
      aria-label={`بارکد دوبعدی نوبت ${code}`}
    >
      <rect width={totalView} height={totalView} rx="8" fill="#FFFFFF" />
      {cells.map(({ r, c }) => (
        <rect
          key={`${r}-${c}`}
          x={pad + c * cellPx}
          y={pad + r * cellPx}
          width={cellPx - 1}
          height={cellPx - 1}
          rx="1.2"
          fill={(r + c) % 5 === 0 ? "#0D9488" : "#0F172A"}
        />
      ))}
      {renderFinder(pad, pad)}
      {renderFinder(pad + (gridSize - 3.5) * cellPx, pad)}
      {renderFinder(pad, pad + (gridSize - 3.5) * cellPx)}
    </svg>
  );
}

export function AppointmentBarcode({ code }: { code: string }) {
  const bars: number[] = [];
  for (let i = 0; i < 34; i++) {
    const ch = code.charCodeAt(i % code.length) + i * 19;
    bars.push((ch % 3) + 1);
  }

  let xCursor = 4;
  return (
    <svg
      viewBox="0 0 220 38"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-48 h-9"
      aria-hidden="true"
    >
      {bars.map((w, idx) => {
        const currentX = xCursor;
        xCursor += w * 1.6 + 2.2;
        if (currentX > 212) return null;
        return (
          <rect
            key={idx}
            x={currentX}
            y={3}
            width={w * 1.4}
            height={idx % 6 === 0 ? 32 : 27}
            rx="0.6"
            fill={idx % 9 === 0 ? "#0D9488" : "#0F172A"}
          />
        );
      })}
    </svg>
  );
}
