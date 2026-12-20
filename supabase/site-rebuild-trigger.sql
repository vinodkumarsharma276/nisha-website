-- Rebuild the public site whenever Nisha publishes, edits or deletes an article or a deadline,
-- so readers get the change from GitHub Pages within a few minutes (the site is static: public
-- pages don't query Supabase). Run once in the Supabase SQL editor; safe to re-run.
--
-- Needs a fine-grained GitHub token stored in Supabase Vault:
--   GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token
--     Repository access: Only select repositories → nisha-website
--     Permissions: Actions → Read and write   (nothing else)
--   then, in the SQL editor:
--     select vault.create_secret('<token>', 'github_site_rebuild_token', 'Triggers the GitHub Pages deploy workflow');
--   To replace it later:
--     select vault.update_secret((select id from vault.secrets where name = 'github_site_rebuild_token'), '<new token>');
--
-- Without the secret the trigger does nothing; the daily scheduled rebuild still runs.

create extension if not exists pg_net with schema extensions;

create or replace function public.request_site_rebuild()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text;
begin
  select decrypted_secret into token
  from vault.decrypted_secrets
  where name = 'github_site_rebuild_token'
  limit 1;

  if token is null then
    return null;
  end if;

  -- Asynchronous (pg_net queues the request), so saving in the admin never waits on GitHub.
  perform net.http_post(
    url := 'https://api.github.com/repos/vinodkumarsharma276/nisha-website/actions/workflows/deploy.yml/dispatches',
    body := jsonb_build_object('ref', 'main'),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || token,
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'nisha-website-supabase',
      'Content-Type', 'application/json'
    ),
    timeout_milliseconds := 10000
  );
  return null;
end;
$$;

revoke all on function public.request_site_rebuild() from public, anon, authenticated;

-- Statement-level: bulk changes (e.g. "Load FY dates", 60 rows) request a single rebuild.
drop trigger if exists rebuild_site_on_change on public.blogs;
create trigger rebuild_site_on_change
  after insert or update or delete on public.blogs
  for each statement execute function public.request_site_rebuild();

drop trigger if exists rebuild_site_on_change on public.compliance_deadlines;
create trigger rebuild_site_on_change
  after insert or update or delete on public.compliance_deadlines
  for each statement execute function public.request_site_rebuild();

-- Check recent calls (status 204 = GitHub accepted the rebuild):
--   select id, status_code, content, created from net._http_response order by created desc limit 5;
