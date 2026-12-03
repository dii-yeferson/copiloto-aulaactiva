create table public.chat_suggestions (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(btrim(question)) between 4 and 280),
  query_id integer null check (query_id between 1 and 10),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index chat_suggestions_query_id_unique
  on public.chat_suggestions (query_id)
  where query_id is not null;

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  question text not null check (char_length(btrim(question)) between 1 and 2000),
  answer text not null default '' check (char_length(answer) <= 5000),
  mode text not null default 'ia' check (mode in ('ia', 'predefinida', 'conversacion')),
  created_at timestamptz not null default now()
);

create index chat_messages_created_at_desc_idx
  on public.chat_messages (created_at desc);
create index chat_messages_conversation_created_idx
  on public.chat_messages (conversation_id, created_at asc);

alter table public.chat_suggestions enable row level security;
alter table public.chat_messages enable row level security;

revoke all privileges on table public.chat_suggestions from anon, authenticated;
revoke all privileges on table public.chat_messages from anon, authenticated;
grant select, insert, update, delete on table public.chat_suggestions to service_role;
grant select, insert, update, delete on table public.chat_messages to service_role;

comment on table public.chat_suggestions is
  'Sugerencias del chat AulaActiva. Solo accesibles por backend con privilegios de servidor.';
comment on table public.chat_messages is
  'Mensajes opt-in del chat AulaActiva. Sin nombres, IP ni identificadores de usuario. Retención visible de 30 días en el panel.';

insert into public.chat_suggestions (question, query_id, sort_order) values
  ('¿Cuántos suscriptores tiene la base?', 1, 10),
  ('¿Cuántos suscriptores hay por segmento?', 2, 20),
  ('¿Cuántos suscriptores dieron consentimiento de contacto?', 3, 30),
  ('¿Qué área tuvo más solicitudes de tutoría en las últimas 4 semanas?', 4, 40),
  ('¿Cuántas solicitudes de tutoría quedaron sin atender por área en 2026?', 5, 50),
  ('¿Cuántas solicitudes de tutoría hubo por año y área?', 6, 60),
  ('¿Cuántas horas de tutoría tiene disponibles cada área?', 7, 70),
  ('¿Cuál es el presupuesto de tutorías de noviembre?', 8, 80),
  ('¿Qué recibe un suscriptor al completar un curso? (versión vigente)', 9, 90),
  ('¿AulaActiva ofrece clases presenciales? (versión vigente)', 10, 100);

-- This function is installed by the project's automatic RLS setting. The event trigger
-- keeps working, while API roles cannot invoke the SECURITY DEFINER function through RPC.
revoke all privileges on function public.rls_auto_enable() from public, anon, authenticated;

