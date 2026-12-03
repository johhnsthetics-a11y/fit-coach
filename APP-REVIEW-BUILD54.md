# Coach Fit Pro 1.0 (54)

## Integration record

The supplied build54 patch was based on build47. Its app changes were ported onto
commit 15243ddd (build53), preserving the later purchase verification, account
binding, camera permissions and security corrections. The supplied full ZIP was
not used to replace this repository.

The demo uses synthetic data in separate session storage. Switching modes reloads
the app to end existing listeners. Backend requests and the real subscription
component are disabled inside the demo. Real-account data is not deleted when
entering or leaving it. The custom exercise library is also isolated.

The admin and marketing routes are blocked at runtime on iOS, not stripped from
the JavaScript bundle. No conclusion about Apple's specific reason for guideline
5.6 is asserted here. A public demo does not replace valid review credentials.

## Review notes (English)

Build 54 adds a public, labeled demonstration with fictional data and an in-app
feature guide. From the welcome screen, select "Entrar", then "Explorar
demonstração". The professional workspace includes sample students, workouts,
nutrition plans, check-ins, appointments and assessments. "Área do aluno" opens
a preview of the student experience.

The demo is available to all users. It is local-only and cannot perform real
purchases, restore subscriptions, synchronize records or communicate with other
accounts. Select "Sair" to leave it. Please use the real test credentials supplied
in App Review Information to review authenticated workflows and server features.
The guide describes the role-based partner area; an approved partner account is
needed to access that area. Internal admin and marketing routes cannot be opened
in the iOS app.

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
- Test the actual archive on iPhone and iPad, including photo capture/cancel/denied
  permission, demo entry/exit, account switching, purchase, cancellation, restore,
  subscription-to-account binding and loss of connectivity.
- Test credentials against the backend used by the archive. Provide separate
  credentials for professional, student and any partner features being reviewed.
  Do not put passwords in the repository.
- Include a non-subscribed account for the purchase flow. Explain separately any
  ordinary pre-entitled account supplied to test the tools.
- Attach all subscription products, their screenshots/localizations and the
  intended app version in the same submission as required by App Store Connect.
- The web build and automated checks do not prove native device behavior or
  guarantee App Review approval. This branch alone neither submits nor releases
  the app, and does not change main or the production database.
