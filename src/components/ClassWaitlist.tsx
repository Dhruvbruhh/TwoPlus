// Who is waiting for a full class. A freed seat goes to the first person
// automatically (0037), so this list is for seeing and correcting the queue.
import { Button, Title } from "@/components/kit";
import type { WaitlistRow } from "@/lib/types";

export function ClassWaitlist({
  rows,
  nameOf,
  canEdit,
  onRemove,
}: {
  rows: WaitlistRow[];
  nameOf: (memberId: string) => string;
  canEdit: boolean;
  onRemove: (id: string) => void;
}) {
  if (!rows.length) return null;
  return (
    <>
      <Title>Waitlist</Title>
      {rows.map((row, i) => (
        <div className="detail-line" key={row.id}>
          <span>
            {i + 1}. {nameOf(row.member_id)}
          </span>
          {canEdit && (
            <span className="detail-actions">
              <Button secondary type="button" onClick={() => onRemove(row.id)}>
                Remove
              </Button>
            </span>
          )}
        </div>
      ))}
      <p className="muted">
        When a seat is cancelled, the first person here gets it. TwoPlus does not message them, so
        let them know.
      </p>
    </>
  );
}
