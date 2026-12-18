# Coach Fit Pro 1.0 (54)

## Integration record

The supplied build54 patch was based on build47. Its app changes were ported onto
commit 15243ddd (build53), preserving the later purchase verification, account
binding, camera permissions and security corrections. The supplied full ZIP was
not used to replace this repository.

The demo uses synthetic data in separate session storage. Switching modes reloads
the app to end existing listeners. Requests to the Coach Fit backend are disabled
inside the demo. The subscription screen remains visible and queries StoreKit
products, but purchase, restore, entitlement synchronization and transaction
watchers are disabled in this mode. Real-account data is not deleted when
entering or leaving it. The custom exercise library is also isolated.

The web admin entry points are guarded by the compile-time __WEB_ADMIN__ constant.
The iOS build sets it to false and removes unreachable admin components and their
API dependencies through tree shaking. The normal web build retains them.
An artifact gate checks all generated JavaScript/HTML/source maps for 18 admin
markers, including routes and administrative RPCs. Tests also verify that the
student-access admin and chat-report admin components emit zero code on iOS.
The workflow checks again after Capacitor copies assets into the native project.
The marketing preview remains blocked at runtime; it is not claimed to be stripped.
No conclusion about Apple's specific reason for guideline 5.6 is asserted here.
A public demo does not replace valid review credentials.

## Review notes (English)

Build 54 adds a public, labeled demonstration with fictional data and an in-app
feature guide. From the welcome screen, select "Entrar", then "Explorar
demonstração". The professional workspace includes sample students, workouts,
nutrition plans, check-ins, appointments and assessments. "Área do aluno" opens
a preview of the student experience.

The demo is available to all users. Its fictional workspace is local and cannot
perform real purchases, restore subscriptions, synchronize records or communicate
with other accounts. "Minha assinatura" shows the three subscription cycles,
prices queried from StoreKit on iOS, renewal terms and legal links. Purchase and
restore controls are visibly disabled and explained. When StoreKit is unavailable,
prices are marked unavailable; the demo does not invent an Apple price.
Select "Sair" to leave it. Please use the real test credentials supplied
in App Review Information to review authenticated workflows and server features.
The guide describes the role-based partner area; an approved partner account is
needed to access that area. Internal administrative tooling is excluded from the
iOS production bundle, together with the commercial marketing preview and web
checkout code/URLs. The iOS subscription screen uses StoreKit, not web checkout.

To test subscriptions, leave the demo and sign in with a test professional account
without an active subscription. Open "Assinatura" and select a plan. iOS purchases
use StoreKit and access is granted only after server verification. "Restaurar
compras" restores an existing purchase associated with the appropriate account.
Sandbox purchases do not create a real charge. A previously subscribed sandbox
Apple Account may already own a subscription; please use the matching app account
or a clean sandbox purchase history when testing a new purchase.

Products: br.com.coachfitpro.ios.profissional.mensal,
br.com.coachfitpro.ios.profissional.semestral,
br.com.coachfitpro.ios.profissional.anual.

Please identify any specific screen or behavior that remains unclear under
guideline 5.6 so we can provide precise reproduction steps and access details.

## Before submission

- Run the manual iOS workflow on release/ios54-review-compliance-20261203 with
  version 1.0 and build 54. Use verify first; testflight performs the upload.
- Confirm that 54 is still an unused build number in App Store Connect.
- For local iOS assets use `pnpm build:ios` (writes dist-ios) or `pnpm ios:sync`
  (builds the iOS target into dist and copies it to Capacitor). A normal `pnpm build`
  creates the web target, which intentionally contains the admin tools.
- Test the actual archive on iPhone and iPad, including photo capture/cancel/denied
  permission, demo entry/exit, account switching, purchase, cancellation, restore,
  subscription-to-account binding and loss of connectivity.
- Test credentials against the backend used by the archive. Provide separate
  credentials for professional, student and any partner features being reviewed.
  Do not put passwords in the repository.
- Include a non-subscribed account for the purchase flow. Explain separately any
  ordinary pre-entitled account supplied to test the tools.
- An active professional account is for testing the tools, not a substitute for
  the non-subscribed account required to test a new purchase. Provide a linked
  student and a partner account when those role-specific workflows need review.
- Attach all subscription products, their screenshots/localizations and the
  intended app version in the same submission as required by App Store Connect.
- The web build and automated checks do not prove native device behavior or
  guarantee App Review approval. This branch alone neither submits nor releases
  the app, and does not change main or the production database.

## Follow-up verification

- Browser simulation: demo subscription in light/dark at widths 390 and 820.
  All three cycles remain selectable, prices come from the mocked StoreKit
  response rather than the fixed catalog, renewal/legal content is visible,
  purchase/restore are disabled, and no entitlement or transaction watcher is
  invoked in demo. Unavailable StoreKit prices are not replaced with invented ones.
- Existing purchase cancellation, pending purchase, access-grant presentation and
  restart/server-delivery recovery simulations also passed in those viewports.
- iOS production artifact scan: 7 files, zero of the 25 admin/commercial markers,
  checked case-insensitively. Web production retains all 25. The gate also checks
  that web subscription and admin components have zero rendered code on iOS.
- The five requested terms are absent from dist-ios/assets/*.js:
  pagamento.coachfitpro.com.br, cartpanda, lastlink, preview=vendas, Admin Master.
- iOS-target browser smoke covers login, the legacy preview URL, 15 demo screens,
  student preview, reload and exit; no console errors or demo backend requests.
- Complete typecheck output and its limited scope: TYPECHECK-BUILD54.md.
- Historical delivery: commit 596a3c6 was archived and uploaded as 1.0 (54) in
  run 47138777247. Physical-device verification was not performed.
- Subsequent privacy audit found a missing app-owned manifest and photo-library
  usage description. See IOS-PRIVACY-AUDIT.md. Those source changes are not in the
  already uploaded binary. Do not reuse build 54 for another upload.
- No production accounts or subscriptions were created or modified.
