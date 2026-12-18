-- 0040: Supabase advisor follow-ups.
--
-- 1. Fixed search_path on the two trigger functions the linter flags
--    (function_search_path_mutable). Bodies unchanged; now() and current_user
--    resolve from pg_catalog, which is always searched.
-- 2. Supabase grants EXECUTE on new public functions to anon by default.
--    Every SECURITY DEFINER function below needs a signed-in user, so anon
--    loses EXECUTE. Kept for anon: submit_demo_request (public website form)
--    and the RLS helpers is_org_member, org_role and org_has_role, which
--    policies may evaluate for any caller and which answer false for anon.

alter function public.set_updated_at() set search_path = '';
alter function public.members_keep_link() set search_path = '';

revoke execute on function public.accept_privacy_notice() from public, anon;
revoke execute on function public.book_class(uuid) from public, anon;
revoke execute on function public.claim_member_account() from public, anon;
revoke execute on function public.class_seats() from public, anon;
revoke execute on function public.create_organization(text, text, text, text, text) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
revoke execute on function public.delete_organization(uuid) from public, anon;
revoke execute on function public.member_is_minor(uuid) from public, anon;
revoke execute on function public.set_member_diet_preference(uuid, text) from public, anon;
revoke execute on function public.set_member_safety(uuid, text, text[], date) from public, anon;
-- Trigger functions: Postgres does not check EXECUTE when a trigger fires.
revoke execute on function public.enforce_member_plan_limit() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Re-grant to signed-in users in case a revoke from public removed their only grant.
grant execute on function public.accept_privacy_notice() to authenticated;
grant execute on function public.book_class(uuid) to authenticated;
grant execute on function public.claim_member_account() to authenticated;
grant execute on function public.class_seats() to authenticated;
grant execute on function public.create_organization(text, text, text, text, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.delete_organization(uuid) to authenticated;
grant execute on function public.member_is_minor(uuid) to authenticated;
grant execute on function public.set_member_diet_preference(uuid, text) to authenticated;
grant execute on function public.set_member_safety(uuid, text, text[], date) to authenticated;
