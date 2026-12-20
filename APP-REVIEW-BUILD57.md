# Coach Fit Pro 1.0 (57)

## Change record

Build 57 is a surgical continuation of builds 54, 55 and 56 (branch
release/ios54-review-compliance-20261203, commit 0167e2aa). Build 56 was
uploaded, but the tested binary still showed copy removed from this package;
57 is the first upload built from this verified source. Only build
numbering, public version marker, cache name, CI workflow defaults and the
related tests changed; no product behavior was modified. The build 54 binary
already uploaded to TestFlight does not include the latest privacy manifest and
photo-library changes, so it must not be reused; 57 is the next upload.

## Review notes (English)

Build 57 includes a public, labeled demonstration with fictional data and an
in-app feature guide. From the welcome screen, select "Entrar", then
"Explorar demonstração". The professional workspace includes sample students,
workouts, nutrition plans, check-ins, appointments and assessments. "Área do
aluno" opens a preview of the student experience.

The demo is available to all users. Its fictional workspace uses separate
session storage and cannot perform real purchases, restore subscriptions,
synchronize records or communicate with other accounts; backend requests are
disabled inside the demo and switching modes reloads the app to end existing
listeners. Real-account data is not deleted when entering or leaving it. The
custom exercise library is isolated as well. "Minha assinatura" shows the three
subscription cycles, prices queried from StoreKit on iOS, renewal terms and
legal links. Purchase and restore controls are visibly disabled and explained.
When StoreKit is unavailable, prices are marked unavailable; the demo does not
invent an Apple price. In real accounts the headline price is always the price
returned by StoreKit for the shopper's storefront; Brazilian reference amounts
are shown only when the App Store charges in BRL. Select "Sair" to leave it.

Please use the real test credentials supplied in App Review Information to
review authenticated workflows and server features. The guide describes the
role-based partner area; an approved partner account is needed to access that
area. Internal administrative tooling is excluded from the iOS production
bundle (compile-time gate plus artifact check for 18 admin markers), together
with the commercial marketing preview and web checkout code/URLs. The marketing
preview remains blocked at runtime; it is not claimed to be stripped. The iOS
subscription screen uses StoreKit, not web checkout.

To test subscriptions, leave the demo and sign in with a test professional
account without an active subscription. Open "Assinatura" and select a plan.
iOS purchases use StoreKit and access is granted only after server verification.
"Restaurar compras" restores an existing purchase associated with the
appropriate account. Sandbox purchases do not create a real charge. A
previously subscribed sandbox Apple Account may already own a subscription;
please use the matching app account or a clean sandbox purchase history when
testing a new purchase.

Products: br.com.coachfitpro.ios.profissional.mensal,
br.com.coachfitpro.ios.profissional.semestral,
br.com.coachfitpro.ios.profissional.anual.

Please identify any specific screen or behavior that remains unclear under
guideline 5.6 so we can provide precise reproduction steps and access details.

## Before submission

- Create branch release/ios57-review-compliance-20261203 from the current base,
  apply this source package and push.
- Run the manual iOS workflow on that branch with version 1.0 and build 57.
  Use verify first; testflight performs the upload.
- Confirm that 57 is still an unused build number in App Store Connect.
- For local iOS assets use `pnpm build:ios` (writes dist-ios) or `pnpm ios:sync`
  (builds the iOS target into dist and copies it to Capacitor). A normal
  `pnpm build` creates the web target, which intentionally contains the admin
  tools.
- Test the actual archive on iPhone and iPad, including photo capture/cancel/
  denied permission, gallery access, demo entry/exit, account switching,
  purchase, cancellation, restore, subscription-to-account binding and loss of
  connectivity.
- Test credentials against the backend used by the archive. Provide separate
  credentials for professional, student and any partner features being reviewed.
  Do not put passwords in the repository.
- Include a non-subscribed account for the purchase flow. Explain separately any
  ordinary pre-entitled account supplied to test the tools.
- Attach all subscription products, their screenshots/localizations and the
  intended app version in the same submission as required by App Store Connect.
- Reconcile the App Privacy form with actual data collection; it was not
  modified by this package.
- The web build and automated checks do not prove native device behavior or
  guarantee App Review approval. This branch alone neither submits nor releases
  the app, and does not change main or the production database.

## Follow-up verification (build 57)

- 555 main tests, 6 iOS privacy tests, 139 subscription tests, 5 review
  compliance tests and 8 demo smoke tests passed.
- Demo smoke: 15 screens, feature guide with 14 features, student preview,
  reload persistence, exit to login, zero console errors, no backend requests
  during the demo and real account data preserved.
- iOS production artifact scan: 7 files, 0 admin markers (gate) and zero
  occurrences of pagamento.coachfitpro, cartpanda, lastlink, preview=vendas,
  "Admin Master", admin-master, admin-affiliate-finance, salesPreview and
  cartpandaCheckoutPlans in dist-ios/assets/*.js.
- TN3181: the Capacitor 8.5.3 (capacitor-swift-pm) and Cordova framework
  manifests ship an empty NSPrivacyAccessedAPITypes. The audit script only
  warns. Capacitor 8.5.3 iOS sources were reviewed and do not use UserDefaults,
  systemUptime, attributesOfItem or volumeAvailableCapacity; no reasons are
  invented and node_modules is not edited. The app-owned
  ios/App/App/PrivacyInfo.xcprivacy is linked to the App target.
- Unsigned archive / privacy audit of the compiled bundle must be produced by
  the macOS workflow verify step before the upload; it cannot be generated in
  this Linux environment.
- Physical-device verification is still required; see ENTREGA-BUILD57.md.
- No production accounts or subscriptions were created or modified.
