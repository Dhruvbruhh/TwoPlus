import type { ReactNode } from "react";
import { Icon } from "@/icons";
import authCss from "./auth.css?inline";

// Auth styles ship inside this chunk as a string and are injected before the
// component mounts. A separate lazy stylesheet could arrive late (or be lost on
// a flaky phone connection) and leave the form unstyled; inline CSS cannot race.
if (typeof document !== "undefined") {
  let style = document.getElementById("auth-styles");
  if (!style) {
    style = document.createElement("style");
    style.id = "auth-styles";
    document.head.append(style);
  }
  style.textContent = authCss;
}

// Split-screen shell for auth pages. Left: brand panel (desktop only).
// Right: the form card. Mobile collapses to a single column.
// `wave` switches the whole page to one centered card.
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  wave = false,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  wave?: boolean;
}) {
  if (wave) {
    return (
      <div className="auth-page auth-page--wall">
        <main className="auth-panel">
          <div className="auth-card">
            <div className="auth-wall-logo">
              <img src="/favicon.svg" alt="" width={28} height={28} />
              TwoPlus
            </div>
            <header>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </header>
            {children}
            {footer && <div className="auth-alt">{footer}</div>}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <aside className="auth-brand" aria-hidden="true">
        <div className="auth-brand-logo">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          TwoPlus
        </div>
        <div className="auth-brand-copy">
          <h2>
            Members, dues and check-ins for your gym.
          </h2>
          <p>
            See who is due, who came in and what was paid today.
          </p>
          <ul className="auth-brand-points">
            <li>
              <Icon name="shield" size={15} /> Each gym sees only its own records
            </li>
            <li>
              <Icon name="wallet" size={15} /> Collections, dues and expenses in one list
            </li>
            <li>
              <Icon name="checkin" size={15} /> Check members in from the front desk
            </li>
          </ul>
        </div>
      </aside>
      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <img src="/favicon.svg" alt="" width={28} height={28} />
            TwoPlus
          </div>
          <header>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </header>
          {children}
          {footer && <div className="auth-alt">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
