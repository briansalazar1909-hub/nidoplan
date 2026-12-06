const PATHS = {
  star: "M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.7L12 17.6 6.1 20.8l1.3-6.7L2.5 9.5l6.6-.8L12 2.5z",
  home: "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5.5h4V20",
  heart: "M12 20.5S3.5 15 3.5 9.2A4.7 4.7 0 0112 6.6a4.7 4.7 0 018.5 2.6C20.5 15 12 20.5 12 20.5z",
  calendar: "M7 2v3M17 2v3M3.5 9h17M5 4.5h14a1.5 1.5 0 011.5 1.5v13A1.5 1.5 0 0119 20.5H5A1.5 1.5 0 013.5 19V6A1.5 1.5 0 015 4.5z",
  gift: "M20 12v8.5H4V12M2.5 8h19v4h-19zM12 8v12.5M12 8c-1.5-4-5.5-4-5.5-1.5S9 8 12 8zm0 0c1.5-4 5.5-4 5.5-1.5S15 8 12 8z",
  users: "M16 20v-1.5a3.5 3.5 0 00-3.5-3.5h-5A3.5 3.5 0 004 18.5V20M10 11.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM20 20v-1.5a3.5 3.5 0 00-2.5-3.35M15.5 4.65a3.5 3.5 0 010 6.7",
  plus: "M12 5v14M5 12h14",
  down: "M6 9l6 6 6-6",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  chat: "M20.5 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1120.5 12z",
  send: "M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z",
  share: "M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v7.5h14V12",
  copy: "M9 9h10.5v10.5H9zM5.5 15H4.5V4.5H15v1",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  edit: "M4 20l1-4L16.5 4.5a2 2 0 013 3L8 19l-4 1z",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3",
  smile: "M12 21a9 9 0 100-18 9 9 0 000 18zM8.5 14a4 4 0 007 0M9 9.5h.01M15 9.5h.01",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  info: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01",
  note: "M6.5 3.5h11a1.5 1.5 0 011.5 1.5v14a1.5 1.5 0 01-1.5 1.5h-11a1.5 1.5 0 01-1.5-1.5V5a1.5 1.5 0 011.5-1.5zM9 3.5v17M12.5 8.5h3.5M12.5 12h3.5",
  link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
  chevrons: "M7 6l5 5 5-5M7 13l5 5 5-5",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name, size = 22, className, filled = false, stroke = 2,
}: { name: IconName; size?: number; className?: string; filled?: boolean; stroke?: number }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" aria-hidden
      fill={filled ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={className}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
