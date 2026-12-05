import type { Animal, Profile } from "@/lib/identity"
import { cn } from "@/lib/utils"

const INK = "#1d1d1f"
const eyes = (y = 21, dx = 4.6, r = 1.7) => (
  <>
    <circle cx={20 - dx} cy={y} r={r} fill={INK} />
    <circle cx={20 + dx} cy={y} r={r} fill={INK} />
    <circle cx={20 - dx + 0.6} cy={y - 0.6} r={0.5} fill="#fff" />
    <circle cx={20 + dx + 0.6} cy={y - 0.6} r={0.5} fill="#fff" />
  </>
)
const cheeks = (y = 25) => (
  <>
    <circle cx={12.6} cy={y} r={1.8} fill="#FF8FA3" opacity={0.45} />
    <circle cx={27.4} cy={y} r={1.8} fill="#FF8FA3" opacity={0.45} />
  </>
)
const smile = (y = 26.4) => <path d={`M17.6 ${y}q2.4 2 4.8 0`} stroke={INK} strokeWidth={1.2} fill="none" strokeLinecap="round" />

/** Simple cartoon faces drawn on a 40×40 grid. */
const FACES: Record<Animal, React.ReactNode> = {
  cat: (
    <>
      <path d="M9.5 15 11 5.5l7 6M30.5 15 29 5.5l-7 6" fill="#F4A55E" />
      <circle cx="20" cy="22" r="12" fill="#F4A55E" />
      <path d="M12.4 12.6 12.6 8l3 2.6M27.6 12.6 27.4 8l-3 2.6" fill="#FFC9A3" />
      {eyes()}
      <path d="M19 24.2h2l-1 1.2z" fill="#E86A7E" />
      {smile(25.8)}
      <path d="M8 24h5M8 26.4l5-.8M32 24h-5M32 26.4l-5-.8" stroke={INK} strokeWidth=".7" strokeLinecap="round" />
    </>
  ),
  fox: (
    <>
      <path d="M8.5 16 10 4.5l8 7.5M31.5 16 30 4.5 22 12" fill="#F07A3C" />
      <path d="M8 21c0-7 5-11 12-11s12 4 12 11c0 6-5 11-12 11S8 27 8 21z" fill="#F07A3C" />
      <path d="M8.6 22c3.6 0 7 2 11.4 9.4C24.4 24 27.8 22 31.4 22 30 28.6 25.4 32 20 32s-10-3.4-11.4-10z" fill="#FFF4EA" />
      {eyes(20.5)}
      <ellipse cx="20" cy="26" rx="1.6" ry="1.2" fill={INK} />
    </>
  ),
  panda: (
    <>
      <circle cx="10.5" cy="12" r="4.6" fill={INK} />
      <circle cx="29.5" cy="12" r="4.6" fill={INK} />
      <circle cx="20" cy="22" r="12" fill="#fff" />
      <ellipse cx="15" cy="21" rx="3.4" ry="4.2" transform="rotate(-20 15 21)" fill={INK} />
      <ellipse cx="25" cy="21" rx="3.4" ry="4.2" transform="rotate(20 25 21)" fill={INK} />
      <circle cx="15.4" cy="20.6" r="1.2" fill="#fff" />
      <circle cx="24.6" cy="20.6" r="1.2" fill="#fff" />
      <ellipse cx="20" cy="25.4" rx="1.8" ry="1.2" fill={INK} />
      {smile(27)}
    </>
  ),
  bear: (
    <>
      <circle cx="10.5" cy="12" r="4.6" fill="#A86B45" />
      <circle cx="29.5" cy="12" r="4.6" fill="#A86B45" />
      <circle cx="10.5" cy="12" r="2.2" fill="#E2B08A" />
      <circle cx="29.5" cy="12" r="2.2" fill="#E2B08A" />
      <circle cx="20" cy="22" r="12" fill="#A86B45" />
      <ellipse cx="20" cy="26" rx="5.4" ry="4.2" fill="#E9C3A2" />
      {eyes(20)}
      <ellipse cx="20" cy="24.6" rx="1.8" ry="1.3" fill={INK} />
      {smile(26.6)}
    </>
  ),
  koala: (
    <>
      <circle cx="9" cy="14" r="6" fill="#9AA4B0" />
      <circle cx="31" cy="14" r="6" fill="#9AA4B0" />
      <circle cx="9" cy="14" r="3.4" fill="#F3D7DE" />
      <circle cx="31" cy="14" r="3.4" fill="#F3D7DE" />
      <circle cx="20" cy="22" r="11.5" fill="#B4BDC7" />
      {eyes(20, 5)}
      <ellipse cx="20" cy="25" rx="2.8" ry="3.4" fill="#3A3F47" />
      {cheeks(26)}
    </>
  ),
  frog: (
    <>
      <circle cx="13.5" cy="12.5" r="5" fill="#6CC072" />
      <circle cx="26.5" cy="12.5" r="5" fill="#6CC072" />
      <path d="M7 23c0-6 6-9.5 13-9.5S33 17 33 23c0 5.6-5.8 9-13 9S7 28.6 7 23z" fill="#6CC072" />
      <circle cx="13.5" cy="12.5" r="3" fill="#fff" />
      <circle cx="26.5" cy="12.5" r="3" fill="#fff" />
      <circle cx="14" cy="12.8" r="1.6" fill={INK} />
      <circle cx="27" cy="12.8" r="1.6" fill={INK} />
      <path d="M13 24.6q7 5 14 0" stroke={INK} strokeWidth="1.3" fill="none" strokeLinecap="round" />
      {cheeks(24)}
    </>
  ),
  penguin: (
    <>
      <circle cx="20" cy="21" r="12.5" fill="#2B2D33" />
      <path d="M11 23c0-5 3.6-8.4 6.4-8.4 1.2 0 2 .8 2.6 1.8.6-1 1.4-1.8 2.6-1.8 2.8 0 6.4 3.4 6.4 8.4 0 5-4 8.4-9 8.4s-9-3.4-9-8.4z" fill="#fff" />
      {eyes(21.4, 4.2, 1.5)}
      <path d="M17.8 24.4h4.4L20 27z" fill="#FFA43A" />
      {cheeks(25.6)}
    </>
  ),
  bunny: (
    <>
      <ellipse cx="14" cy="9.5" rx="3.4" ry="8" fill="#F5EEE8" />
      <ellipse cx="26" cy="9.5" rx="3.4" ry="8" fill="#F5EEE8" />
      <ellipse cx="14" cy="10" rx="1.7" ry="5.6" fill="#FFC2CF" />
      <ellipse cx="26" cy="10" rx="1.7" ry="5.6" fill="#FFC2CF" />
      <circle cx="20" cy="23" r="11" fill="#F5EEE8" />
      {eyes(22, 4.4)}
      <path d="M18.8 25h2.4L20 26.4z" fill="#F07B95" />
      <path d="M20 26.4v1.4M20 27.8q-1.4 1.2-2.6.4M20 27.8q1.4 1.2 2.6.4" stroke={INK} strokeWidth=".9" fill="none" strokeLinecap="round" />
      {cheeks(26)}
    </>
  ),
  owl: (
    <>
      <path d="M9 13 11 6.5l5 4.5M31 13l-2-6.5-5 4.5" fill="#8C6A4F" />
      <circle cx="20" cy="21.5" r="12" fill="#8C6A4F" />
      <circle cx="15" cy="20" r="4.6" fill="#fff" />
      <circle cx="25" cy="20" r="4.6" fill="#fff" />
      <circle cx="15.4" cy="20.4" r="2.2" fill={INK} />
      <circle cx="25.4" cy="20.4" r="2.2" fill={INK} />
      <path d="M18.4 24.4h3.2L20 27.4z" fill="#FFA43A" />
      <path d="M15 29.4q1.2-1.4 2.4 0M18.8 29.8q1.2-1.4 2.4 0M22.6 29.4q1.2-1.4 2.4 0" stroke="#C7A386" strokeWidth=".9" fill="none" />
    </>
  ),
  otter: (
    <>
      <circle cx="11" cy="14" r="3.4" fill="#B5845E" />
      <circle cx="29" cy="14" r="3.4" fill="#B5845E" />
      <circle cx="20" cy="22" r="12" fill="#B5845E" />
      <ellipse cx="20" cy="26.4" rx="6.8" ry="4.8" fill="#EBD3BC" />
      {eyes(20.4)}
      <ellipse cx="20" cy="24.4" rx="2" ry="1.4" fill={INK} />
      <circle cx="16.4" cy="27" r=".5" fill={INK} />
      <circle cx="23.6" cy="27" r=".5" fill={INK} />
      {smile(26.2)}
    </>
  ),
}

export function Avatar({ profile, size = 32, className, ring }: { profile: Profile; size?: number; className?: string; ring?: boolean }) {
  return (
    <span className={cn("inline-flex shrink-0 overflow-hidden rounded-full", ring && "ring-2 ring-white", className)} style={{ width: size, height: size, background: profile.bg }}>
      <svg viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={profile.name}>
        <g transform="translate(0 2)">{FACES[profile.animal]}</g>
      </svg>
    </span>
  )
}
