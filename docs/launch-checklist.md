# Aye-aye Production Launch Checklist

## Build And Runtime
- [x] `npm.cmd install` completed.
- [x] `npm.cmd run build` completed.
- [x] `npm.cmd run typecheck` completed.
- [x] Unit/render/backend test suite passes.
- [x] Playwright e2e suite exists for iPhone and Android critical flows.

## Environment
- [ ] Set `NEXT_PUBLIC_SITE_URL` to the production HTTPS origin.
- [ ] Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- [ ] Set server-only `SUPABASE_SERVICE_ROLE_KEY` outside the frontend runtime.
- [ ] Set server-only `OPENAI_API_KEY` outside the frontend runtime.
- [ ] Confirm no server-only key is prefixed with `NEXT_PUBLIC_`.

## SEO And Sharing
- [x] SEO metadata configured in `app/layout.tsx`.
- [x] OpenGraph image configured at `/og-image.svg`.
- [x] Browser/PWA icon configured at `/icon.svg`.
- [x] Manifest available at `/manifest.webmanifest`.

## Analytics
- [x] `room_created`
- [x] `invite_shared`
- [x] `user_joined`
- [x] `vote_submitted`
- [x] `result_shared`

## Trust And Safety
- [x] Pseudos pass moderation before persistence when provider is configured.
- [x] Future free text/image moderation path exists.
- [x] Reports, rejected content, blocked rooms and audit logs are modeled.
- [ ] Protect `/admin/safety` with real authentication before public launch.
- [ ] Add human review workflow ownership and response-time target.

## Mobile UX
- [x] Mobile-first layouts.
- [x] iPhone and Android e2e viewports.
- [x] No horizontal overflow in critical e2e states.
- [x] Share fallback when Web Share is unavailable.

## Final Manual Checks
- [ ] Verify production HTTPS.
- [ ] Verify Supabase RLS with a real project.
- [ ] Verify OpenAI moderation with production key.
- [ ] Verify installability on iOS Safari and Android Chrome.
- [ ] Verify analytics events arrive in the production analytics sink.
