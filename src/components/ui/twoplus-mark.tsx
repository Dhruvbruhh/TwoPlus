// TwoPlus logo mark: a tilted dumbbell, drawn in currentColor so it follows the theme.
export function TwoPlusMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="currentColor" className={className} aria-hidden="true">
      <g transform="translate(32 32) rotate(-28) scale(.9) translate(-32 -32)"><rect x="1" y="26" width="4" height="12" rx={2}/><rect x="8" y="21" width="6" height="22" rx={2.5}/><rect x="17" y="15" width="8" height="34" rx={3}/><rect x="24" y="29" width="16" height="6"/><rect x="39" y="15" width="8" height="34" rx={3}/><rect x="50" y="21" width="6" height="22" rx={2.5}/><rect x="59" y="26" width="4" height="12" rx={2}/></g>
    </svg>
  );
}
