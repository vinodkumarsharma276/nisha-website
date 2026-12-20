-- Email Nisha when someone submits the contact form: each new contact_messages row calls the
-- notify-contact Edge Function (supabase/functions/notify-contact/index.ts), which sends the
-- message via Resend from noreply@canishasharma.com with the visitor as reply-to.
-- Already installed in production; this file records it. Safe to re-run.
--
-- Needs the Vault secret 'contact_webhook_secret' (same value as the function's WEBHOOK_SECRET).

create extension if not exists pg_net with schema extensions;

create or replace function public.notify_contact_message()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_secret text;
begin
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'contact_webhook_secret'
  limit 1;

  perform net.http_post(
    url := 'https://gudowyfkkxsrzgaohkqn.supabase.co/functions/v1/notify-contact',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', coalesce(v_secret, '')
    ),
    body := jsonb_build_object(
      'id', new.id,
      'name', new.name,
      'email', new.email,
      'subject', new.subject,
      'message', new.message,
      'created_at', new.created_at
    )
  );

  return new;
end;
$function$;

drop trigger if exists on_contact_message_created on public.contact_messages;
create trigger on_contact_message_created
  after insert on public.contact_messages
  for each row execute function public.notify_contact_message();
