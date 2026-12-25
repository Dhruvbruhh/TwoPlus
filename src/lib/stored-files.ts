import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Removes stored files through the Storage API: the caller's own member files,
 * or a whole gym's when its owner passes the gym id. SQL cannot delete the
 * files themselves, so this runs before an erasure, which refuses while any
 * remain (migration 0033).
 */
export async function removeStoredFiles(
  supabase: SupabaseClient,
  orgId?: string,
): Promise<number> {
  let removed = 0;
  // The API returns at most 1000 rows, so list again until nothing is left.
  for (;;) {
    const { data, error } = await supabase.rpc("erasable_files", orgId ? { p_organization_id: orgId } : {});
    if (error?.code === "PGRST202") return removed; // before migration 0033
    if (error) throw new Error(error.message || "Could not list the stored photos");
    const files = (data ?? []) as { bucket_id: string; name: string }[];
    if (!files.length) return removed;
    let batch = 0;
    for (const bucket of new Set(files.map((f) => f.bucket_id))) {
      const names = files.filter((f) => f.bucket_id === bucket).map((f) => f.name);
      for (let i = 0; i < names.length; i += 100) {
        const gone = await supabase.storage.from(bucket).remove(names.slice(i, i + 100));
        if (gone.error) throw new Error(gone.error.message || "Could not remove the stored photos");
        batch += gone.data?.length ?? 0;
      }
    }
    // Storage skips files the caller may not delete without an error.
    if (!batch) throw new Error("Could not remove the stored photos");
    removed += batch;
  }
}
