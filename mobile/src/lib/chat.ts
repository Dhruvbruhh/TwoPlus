import { supabase } from "./supabase";
import { isDemo } from "./demo";

/**
 * Gym chat (migration 0043). The database decides who reads and posts where
 * and stamps every message's author and gym; this file only asks. The
 * audience filter below repeats the server's rule so the sample mode, which
 * has no row security, shows a member the same channels the server would.
 */

export type Channel = { id: string; name: string; topic: string | null; audience: "everyone" | "staff"; posting: "everyone" | "staff" };
export type ChatMessage = {
  id: string;
  authorId: string | null;
  authorName: string;
  authorIsStaff: boolean;
  body: string;
  createdAt: string;
  removed: boolean;
};

const MISSING = "Chat needs a database update that has not been applied yet.";
const missing = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "PGRST202" || e.code === "PGRST205" || e.code === "42P01" || /does not exist|schema cache/i.test(e.message ?? ""));

export async function listChannels(orgId: string, isStaff: boolean): Promise<Channel[]> {
  const ensured = await supabase.rpc("ensure_chat_channels", { p_organization_id: orgId });
  if (missing(ensured.error)) throw new Error(MISSING);
  const { data, error } = await supabase
    .from("chat_channels")
    .select("id, name, topic, audience, posting")
    .eq("organization_id", orgId)
    .eq("is_archived", false)
    .order("name");
  if (missing(error)) throw new Error(MISSING);
  if (error) throw new Error(error.message || "Could not load the channels");
  const order = ["announcements", "general", "staff"];
  return ((data as Channel[]) ?? [])
    .filter((c) => isStaff || c.audience === "everyone")
    .sort((a, b) => (order.indexOf(a.name) + 1 || 99) - (order.indexOf(b.name) + 1 || 99) || a.name.localeCompare(b.name));
}

type MessageRow = {
  id: string;
  author_user_id: string | null;
  author_name: string;
  author_is_staff: boolean;
  body: string;
  created_at: string;
  deleted_at: string | null;
};
const toMessage = (r: MessageRow): ChatMessage => ({
  id: r.id,
  authorId: r.author_user_id,
  authorName: r.author_name || "Member",
  authorIsStaff: r.author_is_staff,
  body: r.body,
  createdAt: r.created_at,
  removed: !!r.deleted_at,
});

/** The latest 100 messages, oldest first. shortcut: no paging past 100, add "load earlier" when a gym asks. */
export async function listMessages(channelId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("chat_messages")
    .select("id, author_user_id, author_name, author_is_staff, body, created_at, deleted_at")
    .eq("channel_id", channelId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message || "Could not load messages");
  return ((data as MessageRow[]) ?? []).map(toMessage).reverse();
}

/**
 * The server overwrites author, name, staff flag and gym from the session;
 * the values sent here only fill the sample mode, which has no trigger.
 */
export async function sendMessage(orgId: string, channelId: string, body: string, me: { id: string; name: string; isStaff: boolean }) {
  const text = body.trim();
  if (!text) throw new Error("Write a message first");
  if (text.length > 2000) throw new Error("Keep it under 2,000 characters");
  const { error } = await supabase.from("chat_messages").insert({
    organization_id: orgId,
    channel_id: channelId,
    body: text,
    author_user_id: me.id,
    author_name: me.name,
    author_is_staff: me.isStaff,
  });
  if (error?.code === "42501" || /row-level security/i.test(error?.message ?? "")) {
    throw new Error("Only staff can post in this channel");
  }
  if (error) throw new Error(error.message || "Could not send the message");
}

export async function removeMessage(messageId: string) {
  const { error } = await supabase.rpc("delete_chat_message", { p_message_id: messageId });
  if (error) throw new Error(error.message || "Could not remove the message");
}

/** New messages as they arrive. Returns the unsubscribe; the sample mode has no live updates. */
export function onNewMessage(channelId: string, run: () => void): () => void {
  if (isDemo()) return () => {};
  const live = supabase
    .channel(`chat:${channelId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages", filter: `channel_id=eq.${channelId}` }, run)
    .subscribe();
  return () => void supabase.removeChannel(live);
}
