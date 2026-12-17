-- With a saved provider signature the provider signs at creation. Editing must then stay "in place"
-- until the CLIENT has signed: the provider's signature on the old text is dropped (and logged) and is
-- re-applied by the app. Only a client signature makes an edit a new version (N+1).
create or replace function public.agreement_admin_update(p_id uuid, p_content jsonb, p_hash text, p_invite_email text, p_token_hash text, p_expires_at timestamptz)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare a public.sign_agreements; n uuid := gen_random_uuid(); client_signed boolean;
begin
  perform public.crm_require_owner();
  perform public.agreement_check_content(p_content, p_hash);
  if p_invite_email is null or p_invite_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_expires_at is null or p_expires_at <= now() then
    raise exception 'invalid invite' using errcode = '22023';
  end if;
  select * into a from public.sign_agreements where id = p_id for update;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if a.status = 'superseded' then raise exception 'superseded' using errcode = 'CF409', hint = 'superseded'; end if;
  select exists (select 1 from public.sign_agreement_signatures where agreement_id = a.id and role = 'client') into client_signed;

  if not client_signed then
    if p_hash is distinct from a.content_hash then
      if exists (select 1 from public.sign_agreement_signatures where agreement_id = a.id and role = 'provider') then
        delete from public.sign_agreement_signatures where agreement_id = a.id and role = 'provider';
        perform public.agreement_log(a.id, 'updated', 'owner', jsonb_build_object('providerSignatureCleared', true));
      end if;
    end if;
    update public.sign_agreements set content = p_content, content_hash = p_hash, updated_at = now() where id = a.id;
    update public.sign_agreement_invites set invite_email = lower(btrim(p_invite_email)), expires_at = p_expires_at
     where agreement_id = a.id and revoked_at is null;
    perform public.agreement_log(a.id, 'updated', 'owner', jsonb_build_object('inPlace', true));
    return jsonb_build_object('id', a.id, 'versionCreated', false, 'version', a.version, 'publicId', a.public_id, 'contentHash', p_hash);
  end if;

  if p_hash = a.content_hash then
    raise exception 'no change' using errcode = '22023', hint = 'no_change';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid invite' using errcode = '22023';
  end if;
  insert into public.sign_agreements (id, public_id, version, root_id, parent_id, content, content_hash, created_by)
  values (n, a.public_id, a.version + 1, a.root_id, a.id, p_content, p_hash, auth.uid());
  insert into public.sign_agreement_invites (agreement_id, invite_email, token_hash, expires_at)
  values (n, lower(btrim(p_invite_email)), p_token_hash, p_expires_at);
  update public.sign_agreements set status = 'superseded', superseded_at = now(), updated_at = now() where id = a.id;
  update public.sign_agreement_invites set revoked_at = now() where agreement_id = a.id and revoked_at is null;
  perform public.agreement_log(a.id, 'superseded', 'owner', jsonb_build_object('by', n, 'version', a.version + 1));
  perform public.agreement_log(n, 'created', 'owner', jsonb_build_object('version', a.version + 1, 'from', a.id));
  perform public.agreement_log(n, 'link_created', 'owner', jsonb_build_object('expiresAt', p_expires_at));
  return jsonb_build_object('id', n, 'versionCreated', true, 'version', a.version + 1, 'publicId', a.public_id, 'contentHash', p_hash);
end;
$$;
