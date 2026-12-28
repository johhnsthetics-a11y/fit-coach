begin;

alter table public.professional_communities
  add column brand_color text not null default '#08765A' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  add column brand_accent text not null default '#49E5BD' check (brand_accent ~ '^#[0-9A-Fa-f]{6}$'),
  add column brand_logo_path text;

-- Only the owner can change branding; no general UPDATE permission is granted.
create function public.update_community_branding(p_id uuid, p_color text, p_accent text, p_logo_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not community_private.owns(p_id) then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if p_color is null or p_color !~ '^#[0-9A-Fa-f]{6}$' or p_accent is null or p_accent !~ '^#[0-9A-Fa-f]{6}$' or
    (p_logo_path is not null and p_logo_path not like p_id::text || '/' || auth.uid()::text || '/branding-%') then
    raise exception 'Identidade visual inválida' using errcode = '22023';
  end if;
  update public.professional_communities set brand_color = p_color, brand_accent = p_accent, brand_logo_path = p_logo_path where id = p_id;
end;
$$;
revoke all on function public.update_community_branding(uuid, text, text, text) from public, anon;
grant execute on function public.update_community_branding(uuid, text, text, text) to authenticated;
commit;
