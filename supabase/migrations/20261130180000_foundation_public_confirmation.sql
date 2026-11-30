create table public.foundation_public_confirmation_codes (
  invite_id uuid primary key references public.foundation_contract_invites(id),
  code_hash text not null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  attempts integer not null default 0,
  checked_at timestamptz,
  delivered_at timestamptz
);
alter table public.foundation_public_confirmation_codes enable row level security;
revoke all on public.foundation_public_confirmation_codes from public, anon, authenticated;
grant select,insert,update on public.foundation_public_confirmation_codes to service_role;

create function public.foundation_issue_public_code(p_invite uuid, p_hash text)
returns boolean language sql security invoker set search_path='' as $$
  with issued as (
    insert into public.foundation_public_confirmation_codes(invite_id,code_hash,expires_at)
    select id,p_hash,now()+interval '15 minutes' from public.foundation_contract_invites
    where id=p_invite and revoked_at is null and expires_at>now()
    on conflict(invite_id) do update set code_hash=excluded.code_hash,
      issued_at=now(),expires_at=excluded.expires_at,attempts=0,checked_at=null
    where public.foundation_public_confirmation_codes.issued_at <= now()-interval '5 minutes'
      and public.foundation_public_confirmation_codes.delivered_at is null
    returning invite_id
  ) select exists(select 1 from issued);
$$;

create function public.foundation_check_public_code(p_invite uuid,p_hash text)
returns boolean language sql security invoker set search_path='' as $$
  with attempt as (
    update public.foundation_public_confirmation_codes set
      attempts=attempts+1,
      checked_at=case when code_hash=p_hash then now() else checked_at end
    where invite_id=p_invite and expires_at>now()
      and (attempts<5 or (checked_at is not null and code_hash=p_hash))
    returning code_hash=p_hash as matches
  ) select coalesce((select matches from attempt),false);
$$;

create function public.foundation_save_public_confirmation(
  p_invite uuid,p_hash text,p_group text,p_participant jsonb,p_details jsonb,
  p_snapshot jsonb,p_pdf text,p_sha text
) returns uuid language plpgsql security invoker set search_path='' as $$
declare invitation public.foundation_contract_invites; submission_id uuid;
begin
  select * into invitation from public.foundation_contract_invites where id=p_invite for update;
  if not found or invitation.revoked_at is not null or invitation.expires_at<=now()
    or jsonb_array_length(invitation.groups)<>1 or invitation.groups->0->>'id'<>p_group then
    raise exception 'invalid_invitation';
  end if;
  perform 1 from public.foundation_public_confirmation_codes
    where invite_id=p_invite and code_hash=p_hash and checked_at is not null and expires_at>now()
    for update;
  if not found then raise exception 'invalid_public_code'; end if;
  select id into submission_id from public.foundation_contract_submissions where invite_id=p_invite;
  if submission_id is not null then return submission_id; end if;
  perform public.foundation_record_schedule_response(invitation.token_hash,'yes','');
  perform public.foundation_save_participant_details(invitation.token_hash,p_details,false);
  return public.foundation_submit_contract(invitation.token_hash,p_participant,p_snapshot,p_pdf,p_sha);
end;
$$;

revoke all on function public.foundation_issue_public_code(uuid,text),
  public.foundation_check_public_code(uuid,text),
  public.foundation_save_public_confirmation(uuid,text,text,jsonb,jsonb,jsonb,text,text)
  from public,anon,authenticated;
grant execute on function public.foundation_issue_public_code(uuid,text),
  public.foundation_check_public_code(uuid,text),
  public.foundation_save_public_confirmation(uuid,text,text,jsonb,jsonb,jsonb,text,text)
  to service_role;
