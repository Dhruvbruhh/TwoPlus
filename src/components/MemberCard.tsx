import { useState } from "react";
import { Avatar, Badge } from "@/components/kit";
import { Icon } from "@/icons";
import { dietPrefLabel, goalLabel } from "@/lib/goal-presets";

export type MemberCardData = {
  name: string;
  email: string;
  phone: string;
  plan: string;
  status: string;
  expires: string;
  joined?: string;
  due: string;
  trainer: string;
  memberId?: string;
  membershipId?: string;
  photo?: string;
  /** Readable goal label, shown as a badge on the card. */
  goal?: string;
  dietPreference?: string;
};

type Props = {
  member: MemberCardData;
  selected: boolean;
  onSelect: () => void;
  onOpen: (member: MemberCardData) => void;
  onEdit: (member: MemberCardData) => void;
  onArchive: (member: MemberCardData) => void;
  onCollect?: () => void;
  onWhatsApp?: () => void;
  /** A coach sees the member record, not money or record management. */
  showDues?: boolean;
  canManage?: boolean;
};

export function MemberCard({
  member,
  selected,
  onSelect,
  onOpen,
  onEdit,
  onArchive,
  onCollect,
  onWhatsApp,
  showDues = true,
  canManage = true,
}: Props) {
  const [photoBroken, setPhotoBroken] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const showPhoto = Boolean(member.photo) && !photoBroken;
  const hasDues = member.due !== "₹0" && member.due !== "—";

  // Phone first: it is how the desk tells two members with one name apart.
  const detail = [
    member.phone,
    goalLabel(member.goal),
    dietPrefLabel(member.dietPreference, true),
  ].filter((part) => part && part !== "—");

  return (
    <article className={`member-card${selected ? " is-selected" : ""}`}>
      {canManage && (
        <label className="member-card-select">
          <input
            type="checkbox"
            className="member-card-check"
            aria-label={`Select ${member.name}`}
            checked={selected}
            onChange={onSelect}
          />
        </label>
      )}
      {showPhoto ? (
        <img
          className="member-card-photo"
          src={member.photo}
          alt=""
          width={36}
          height={36}
          loading="lazy"
          onError={() => setPhotoBroken(true)}
        />
      ) : (
        <Avatar name={member.name} />
      )}
      <div className="member-card-who">
        <strong>{member.name}</strong>
        <span>{detail.join(" · ")}</span>
      </div>
      <div className="member-card-plan">
        <span>{member.plan}</span>
        <span className={member.status === "Expired" ? "is-overdue" : undefined}>
          {member.expires === "—"
            ? "No active membership"
            : `${member.status === "Expired" ? "Ended" : "Ends"} ${member.expires}`}
        </span>
      </div>
      <div className="member-card-state">
        <Badge>{member.status}</Badge>
        {showDues && hasDues && <span className="member-card-due">{member.due} due</span>}
      </div>

      <div className="member-card-actions">
        <button
          type="button"
          className="member-card-action"
          aria-label={`View profile for ${member.name}`}
          onClick={() => onOpen(member)}
        >
          Profile
        </button>
        {canManage && (
          <>
            {showDues && hasDues && onCollect && (
              <button
                type="button"
                className="member-card-action is-collect"
                aria-label={`Collect ${member.due} from ${member.name}`}
                onClick={onCollect}
              >
                Collect
              </button>
            )}
            {onWhatsApp && (
              <button
                type="button"
                className="member-card-icon"
                aria-label={`WhatsApp ${member.name}`}
                onClick={onWhatsApp}
              >
                <Icon name="message" size={16} />
              </button>
            )}
            <button
              type="button"
              className="member-card-icon"
              aria-label={`More actions for ${member.name}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              ···
            </button>
          </>
        )}
      </div>

      {canManage && menuOpen && (
        <>
          <div className="member-card-backdrop" onClick={() => setMenuOpen(false)} />
          <div className="member-card-menu" role="menu">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onEdit(member);
              }}
            >
              <Icon name="settings" size={14} />
              Edit details
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onArchive(member);
              }}
            >
              <Icon name="package" size={14} />
              {member.status === "Archived" ? "Restore member" : "Archive member"}
            </button>
          </div>
        </>
      )}
    </article>
  );
}

export function MemberCardSkeleton() {
  return (
    <div className="member-card is-skeleton" aria-hidden="true">
      <span className="skeleton-line" />
      <span className="skeleton-line short" />
    </div>
  );
}
