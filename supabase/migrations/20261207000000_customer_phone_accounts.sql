alter table public.orders
  add column customer_id uuid references auth.users(id) on delete set null;

create index orders_customer_id_idx on public.orders (customer_id, created_at desc);

create policy "Customers can read own orders"
on public.orders for select
to authenticated
using (customer_id = (select auth.uid()));

create policy "Customers can read own order items"
on public.order_items for select
to authenticated
using (
  exists (
    select 1
    from public.orders
    where public.orders.id = public.order_items.order_id
      and public.orders.customer_id = (select auth.uid())
  )
);

create function public.attach_order_customer()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_customer_id uuid := auth.uid();
  v_verified_phone text := auth.jwt() ->> 'phone';
begin
  if v_customer_id is null or v_verified_phone is null then
    raise exception 'Verifica tu teléfono antes de registrar un pedido';
  end if;

  if btrim(new.phone) <> v_verified_phone then
    raise exception 'El teléfono del pedido debe coincidir con el teléfono verificado';
  end if;

  new.customer_id := v_customer_id;
  return new;
end;
$$;

revoke all on function public.attach_order_customer() from public, anon, authenticated;

create trigger orders_attach_customer
before insert on public.orders
for each row execute function public.attach_order_customer();

revoke execute on function public.create_order(text, text, text, text, text, jsonb) from anon;
grant execute on function public.create_order(text, text, text, text, text, jsonb) to authenticated;
