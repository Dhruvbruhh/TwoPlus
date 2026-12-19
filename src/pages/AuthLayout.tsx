import type { ReactNode } from "react";
import { Icon } from "@/icons";
import { AsciiBackground } from "@/components/marketing/AsciiBackground";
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
// `wave` switches the whole page to a centered card with the wall logo;
// `glass` is kept for callers, though every card is the dark glass panel now.
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  wave = false,
  glass = false,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  wave?: boolean;
  glass?: boolean;
}) {
  const cardClass = glass ? "auth-card auth-card--glass" : "auth-card";

  if (wave) {
    return (
      <div className="auth-page auth-page--wall">
        <div className="auth-ascii" aria-hidden="true">
          <AsciiBackground />
        </div>
        <main className="auth-panel">
          <div className={cardClass}>
            <div className="auth-wall-logo">
              <Icon name="activity" size={20} />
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
      <div className="auth-ascii" aria-hidden="true">
        <AsciiBackground />
      </div>
      <aside className="auth-brand" aria-hidden="true">
        <div className="auth-brand-logo">
          <Icon name="activity" size={24} />
          TwoPlus
        </div>
        <div className="auth-brand-copy">
          <h2>
            Run your gym on <em>one</em> calm workspace.
          </h2>
          <p>
            Members, memberships, payments, attendance and your team — connected,
            secure, and organised by gym.
          </p>
          <ul className="auth-brand-points">
            <li>
              <Icon name="shield" size={15} /> Every gym's data isolated and encrypted
            </li>
            <li>
              <Icon name="wallet" size={15} /> Track collections, dues and expenses live
            </li>
            <li>
              <Icon name="checkin" size={15} /> Front-desk check-ins in seconds
            </li>
          </ul>
        </div>
        <div className="auth-brand-footer">TWOPLUS · A LITTLE LESS ADMIN</div>
      </aside>
      <main className="auth-panel">
        <div className={cardClass}>
          <div className="auth-mobile-brand">
            <Icon name="activity" size={20} />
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
