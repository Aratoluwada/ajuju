const PATHS = {
  back: "M15 5l-7 7 7 7",
  close: "M6 6l12 12M18 6L6 18",
  home: "M3.500 11L12 3.500 20.500 11v8a1.500 1.500 0 0 1-1.500 1.500h-4.500V15h-5v5.500H5A1.500 1.500 0 0 1 3.500 19z",
  friends: "M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 4.500a4 4 0 0 1 0 7M18 14.500c2 .8 3.200 2.600 3.500 5.500",
  stickers: "M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z",
  me: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM8.500 14.500c2 2.300 5 2.300 7 0M9 9.500v.5M15 9.500v.5",
  sound: "M4 9.500v5h3.500L13 19V5L7.500 9.500zM16.500 9a4.200 4.200 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11",
  muted: "M4 9.500v5h3.500L13 19V5L7.500 9.500zM17 9.500l5 5M22 9.500l-5 5",
} as const;

export default function Icon({ name, size = 24, filled = false }: { name: keyof typeof PATHS; size?: number; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
