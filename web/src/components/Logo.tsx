/** A price tag with a tick: "the right price". */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H16l12 12-12 12L4 16Z" fill="#1F8A4C" />
      <circle cx="10" cy="10" r="2.2" fill="#F6F3EC" />
      <path d="m12.5 17.5 3 3 6-6.5" fill="none" stroke="#F6F3EC" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
