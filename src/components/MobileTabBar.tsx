// Phone navigation: a fixed bottom tab bar replaces the desktop side rail below
// 768px. "More" opens a sheet with every section the role may open, so nothing
// is reachable only by the wide layout. Every target is a plain Link: the whole
// bar works by tap, with no swipe or hover gesture.
import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon, type IconName } from "@/icons";
import { itemByLabel, pathFor, type NavCategory } from "@/lib/navigation";

type Tab = {
  label: string;
  icon: IconName;
  /** Module labels this tab stands for. */
  match: string[];
  /** The module the tab opens. */
  target: string;
};

const OWNER_TABS: Tab[] = [
  { label: "Home", icon: "dashboard", match: ["Overview"], target: "Overview" },
  { label: "Members", icon: "members", match: ["Members"], target: "Members" },
  { label: "Check-in", icon: "checkin", match: ["Attendance"], target: "Attendance" },
  {
    label: "Money",
    icon: "wallet",
    match: ["Payments", "Close day", "Memberships", "Invoices", "Expenses", "Payroll"],
    target: "Payments",
  },
];

const COACH_TABS: Tab[] = [
  { label: "Home", icon: "dashboard", match: ["Overview"], target: "Overview" },
  { label: "Members", icon: "members", match: ["Members"], target: "Members" },
  {
    label: "Sessions",
    icon: "calendar",
    match: ["Classes & PT"],
    target: "Classes & PT",
  },
  { label: "Check-in", icon: "checkin", match: ["Attendance"], target: "Attendance" },
];

function hrefFor(label: string): string {
  const item = itemByLabel(label);
  return item ? pathFor(item) : "/app/overview/overview";
}

export function MobileTabBar({
  categories,
  active,
  isCoach,
}: {
  categories: NavCategory[];
  active: string;
  isCoach: boolean;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const tabs = isCoach ? COACH_TABS : OWNER_TABS;
  const inTabs = tabs.some((tab) => tab.match.includes(active));

  return (
    <>
      <nav className="mobile-tabbar" aria-label="Primary navigation">
        {tabs.map((tab) => {
          const isActive = tab.match.includes(active);
          return (
            <Link
              key={tab.label}
              to={hrefFor(tab.target)}
              className={isActive ? "mobile-tab is-active" : "mobile-tab"}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon name={tab.icon} size={21} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={inTabs ? "mobile-tab" : "mobile-tab is-active"}
          aria-expanded={moreOpen}
          aria-controls="mobile-more-sheet"
          onClick={() => setMoreOpen((open) => !open)}
        >
          <Icon name="menu" size={21} />
          <span>More</span>
        </button>
      </nav>

      {moreOpen && (
        <>
          <div
            className="mobile-more-backdrop"
            onClick={() => setMoreOpen(false)}
          />
          <section
            id="mobile-more-sheet"
            className="mobile-more"
            role="dialog"
            aria-modal="true"
            aria-label="All sections"
          >
            <div className="mobile-more-head">
              <strong>All sections</strong>
              <button
                type="button"
                className="mobile-more-close"
                aria-label="Close menu"
                onClick={() => setMoreOpen(false)}
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="mobile-more-body">
              {categories.map((category) => (
                <div className="mobile-more-group" key={category.id}>
                  <span>{category.label}</span>
                  {category.items.map((item) => (
                    <Link
                      key={item.id}
                      to={pathFor(item)}
                      className={item.label === active ? "is-active" : undefined}
                      aria-current={item.label === active ? "page" : undefined}
                      onClick={() => setMoreOpen(false)}
                    >
                      <Icon name={item.icon} size={17} />
                      {item.label}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
