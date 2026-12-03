create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

select cron.unschedule(jobid)
from cron.job
where jobname = 'aulaactiva_chat_retention';

select cron.schedule(
  'aulaactiva_chat_retention',
  '0 6 * * *',
  $$delete from public.chat_messages where created_at < now() - interval '30 days';$$
);

