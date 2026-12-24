# Portfolio operations

The public site and the /admin/ sign-in page are static. Only a verified Supabase Auth user listed in public.admin_users can read reports, see drafts, edit projects, manage settings or use the inbox. Public navigation omits the admin route.

## Set up a dedicated Supabase project

1. In a fresh portfolio project apply the four SQL files in supabase/migrations in numeric order. Use the SQL editor or the Supabase CLI. The migrations create admin_users, projects, project_media, visitors, sessions, page_views, analytics_events, contact_messages, site_settings and request_limits. The resume_events and social_clicks views respect the underlying access policies. The private portfolio bucket exposes only files referenced by published projects.
2. On Node 24 run `npm ci` and `node scripts/projects.mjs --seed`. Run the generated SQL in the portfolio SQL editor once. It imports the eight Markdown entries and skips existing slugs. Subsequent changes belong in Project Management.
3. Check `supabase config diff --remote=<ref>` and run `supabase config push --remote=<ref>` to disable public registration and configure the site and password recovery URLs. Create the owner in Authentication, verify their email, and run the following with their Auth UUID.

```sql
insert into public.admin_users(user_id) values ('<owner-uuid>') on conflict do nothing;
```

4. Set Edge Function secrets `PORTFOLIO_ORIGIN` (HTTPS origin without trailing slash) and `RATE_SALT` (unique random high-entropy value). Supabase provides the URL and server keys to the function. Deploy using `supabase functions deploy portfolio --project-ref <ref> --no-verify-jwt`. Public contact and consented analytics use origin, validation and request limits. The deploy action additionally checks the caller's access token and admin role. Only set `TRUSTED_COUNTRY_HEADER` if a trusted gateway overwrites the header. Otherwise country is unknown.
5. In the portfolio repository's Actions variables set `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `PORTFOLIO_CMS=true` after checking the published row count. Use the sb_publishable_ key. Keep service keys, access tokens and passwords out of the repository and browser. Copy .env.example to .env for local builds.
6. Select GitHub Actions as the Pages source. Run Deploy portfolio to GitHub Pages on main. Check the collection count in the build log and verify a project page, /admin/ and the résumé. For immediate CMS dispatch, optionally set `PORTFOLIO_REPOSITORY` (owner/repository) and `PAGES_DISPATCH_TOKEN` in the function's secrets. Use a fine-grained token with Actions write access scoped to this repository.

## Publication and recovery

Pushes to main and manual builds run the full workflow. Scheduled runs at 13 and 43 minutes past each hour compare the published slugs and update timestamps with the deployed revision. GitHub can delay scheduled runs. Saving a draft has no effect on the revision unless it removes an existing publication. The dashboard subscribes once per signed-in tab to site_settings updates. Refresh reloads the current report.

`npm run build` and `npm run dev` prepare projects first. In CMS mode the anonymous build reads only published rows and their images. A successful empty result publishes an empty list. A network outage, server failure or throttled project query uses the checked-in src/content/projects collection. Keep this fallback approved for public release, including after unpublishing an imported project. To retire content permanently remove it from the fallback too. Invalid credentials, malformed documents or missing assets fail the build and retain the previous Pages deployment. Review orphaned uploads in Storage before removing them. Previously public files may be cached.

## Verification

Run `npm run check` and `npm run build` with Node 24. Check keyboard navigation and narrow and wide layouts. For an outage test use a local unreachable Supabase URL with CMS enabled and check the build warning and all eight Markdown routes. Restore the real URL before publishing. Verify anonymous reads of private tables fail, a signed-in user outside admin_users sees only published projects, and an administrator can save a draft and publish it. Compare dist/cms-revision.txt with the live revision after deployment.

Analytics requires opt-in. Visitor IDs expire after 90 days and sessions roll over after 30 minutes of inactivity. Reports use Asia/Kolkata. Résumé counts measure link actions. Use the inbox separately for inquiries from visitors who decline analytics. For password recovery open /admin/, enter the account email, select Reset password and set the new password in Settings after following the recovery link.
