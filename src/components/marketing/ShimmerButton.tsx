import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/** Mint pill with a light sweeping across it. The one primary action on the page. */
export function ShimmerButton({
  to,
  children,
  className = "",
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link to={to} className={`mk-button mk-button--lg mk-shimmer ${className}`.trim()}>
      {children}
    </Link>
  );
}
