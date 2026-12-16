-- =============================================================================
-- Migration: a table when adding a guest, and permanent deletion
--
--   • The couple can choose a table as soon as they add an invitation. An
--     unanswered invitation already reserves its places (private.seats_of);
--     the guest only sees the table after accepting for Yaoundé
--     (private.table_json) and a decline frees it (private.rsvps_after_change).
--   • Capacity check also on a change of kind: turning an individual into a
--     couple sets max_attendees in a BEFORE trigger, which an `update of
--     max_attendees` column list never sees.
--   • purge_guest: the couple can permanently delete an invitation they have
--     already removed. Its reply, wishes and gift reservations go with it;
--     Rapa orders and announced monetary gifts are kept, unlinked.
-- =============================================================================

drop trigger guests_check_table on public.guests;
create trigger guests_check_table
  after insert or update of table_id, max_attendees, kind, deleted_at on public.guests
  for each row execute function private.guests_check_table();


create function public.purge_guest(p_guest_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.guests where id = p_guest_id and deleted_at is not null;
  return found;
end;
$$;

revoke execute on function public.purge_guest(uuid) from public;
revoke execute on function public.purge_guest(uuid) from anon;
grant execute on function public.purge_guest(uuid) to authenticated;
