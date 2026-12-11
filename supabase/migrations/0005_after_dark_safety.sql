-- Between Us — Milestone 5: After Dark Consent & Room Expiry Cleanup

-- Helper function to purge expired or closed rooms and cascade temporary session data
create or replace function public.purge_expired_rooms()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  delete from public.rooms
  where expires_at < now()
     or status = 'closed';

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.purge_expired_rooms() from public;
grant execute on function public.purge_expired_rooms() to service_role;
