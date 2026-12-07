create or replace function public.attach_order_customer()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_customer_id uuid := auth.uid();
  v_auth_provider text := auth.jwt() -> 'app_metadata' ->> 'provider';
  v_verified_phone text := auth.jwt() ->> 'phone';
  v_verified_email text := auth.jwt() ->> 'email';
begin
  if v_customer_id is null or (v_verified_phone is null and v_verified_email is null) then
    raise exception 'Inicia sesión con tu cuenta antes de registrar un pedido';
  end if;

  if v_auth_provider = 'phone'
    and (v_verified_phone is null or btrim(new.phone) <> v_verified_phone)
  then
    raise exception 'El teléfono del pedido debe coincidir con el teléfono verificado';
  end if;

  new.customer_id := v_customer_id;
  return new;
end;
$$;
