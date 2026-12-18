-- Um documento por pessoa com todos os dados do app (contas, lançamentos, orçamento, metas).
-- "revisao" impede que um aparelho sobrescreva sem querer o que outro já enviou:
-- só se atualiza a linha quando a revisão é a mesma que o aparelho leu.

create table public.documentos (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dados jsonb not null,
  revisao bigint not null default 1 check (revisao > 0),
  atualizado_em timestamptz not null default now()
);

alter table public.documentos enable row level security;

revoke all on public.documentos from anon, authenticated;
grant select, insert, update, delete on public.documentos to authenticated;

create policy "dono lê" on public.documentos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.documentos
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.documentos
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.documentos
  for delete to authenticated using ((select auth.uid()) = user_id);

create function public.documentos_carimbar() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger documentos_carimbar before update on public.documentos
  for each row execute function public.documentos_carimbar();
