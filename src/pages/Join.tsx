import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { acceptStaffInvite, myStaffInvites, type MyStaffInvite } from "@/lib/member-api";
import { AuthLayout } from "./AuthLayout";

// Where a staff invite link lands. The link carries no secret: an invite
// belongs to whoever signs in with the confirmed email the gym typed.
export default function Join() {
  const { session, loading } = useAuth();
  const [invites, setInvites] = useState<MyStaffInvite[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    myStaffInvites()
      .then(setInvites)
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not load your invites.");
        setInvites([]);
      });
  }, [userId]);

  const accept = async (id: string) => {
    setBusy(true);
    setError("");
    try {
      await acceptStaffInvite(id);
      // Full load, so every provider re-reads the new role.
      window.location.assign("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept the invite.");
      setBusy(false);
    }
  };

  if (!loading && !session) {
    return (
      <AuthLayout
        title="Join your gym's team"
        subtitle="Use the same email address your gym invited. Any other address will not find the invite."
      >
        <div className="auth-form">
          <Link className="auth-submit" to="/signup">Create your account</Link>
          <p className="auth-alt">
            Already have an account? <Link className="auth-link" to="/login">Sign in</Link>
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Join your gym's team"
      subtitle={session?.user.email ? `Signed in as ${session.user.email}` : "Checking your invites"}
      footer={<Link className="auth-link" to="/member">Not now</Link>}
    >
      <div className="auth-form">
        {error && <div className="auth-alert" role="alert">{error}</div>}
        {!invites ? (
          <p role="status">Checking your invites…</p>
        ) : invites.length ? (
          invites.map((invite) => (
            <button
              key={invite.id}
              className="auth-submit"
              type="button"
              disabled={busy}
              onClick={() => accept(invite.id)}
            >
              {busy ? "Joining…" : `Join ${invite.gym_name} as ${invite.role}`}
            </button>
          ))
        ) : (
          <p>
            There is no open invite for this email. Invites last 7 days. Ask your
            gym to send a new one, and check they typed this exact address.
          </p>
        )}
      </div>
    </AuthLayout>
  );
}
