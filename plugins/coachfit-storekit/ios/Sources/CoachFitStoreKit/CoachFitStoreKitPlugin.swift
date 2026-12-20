import Foundation
import Capacitor
import StoreKit

@objc(CoachFitStoreKitPlugin)
public class CoachFitStoreKitPlugin: CAPPlugin, CAPBridgedPlugin {

    public let identifier = "CoachFitStoreKitPlugin"
    public let jsName = "CoachFitStoreKit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restorePurchases", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getEntitlements", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getPendingTransactions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finishTransaction", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestReview", returnType: CAPPluginReturnPromise)
    ]

    private var transactionUpdates: Task<Void, Never>?
    private let coachFitProductIds: Set<String> = [
        "br.com.coachfitpro.ios.profissional.mensal",
        "br.com.coachfitpro.ios.profissional.semestral",
        "br.com.coachfitpro.ios.profissional.anual"
    ]

    public override func load() {
        transactionUpdates = Task { [weak self] in
            for await result in Transaction.updates {
                guard !Task.isCancelled else { return }
                guard case .verified(let transaction) = result,
                      let self = self,
                      self.coachFitProductIds.contains(transaction.productID) else { continue }
                // Delivery and acknowledgement happen after authenticated server sync.
                await MainActor.run {
                    self.notifyListeners("entitlementsChanged", data: [
                        "accountId": transaction.appAccountToken?.uuidString.lowercased() ?? ""
                    ], retainUntilConsumed: true)
                }
            }
        }
    }

    deinit { transactionUpdates?.cancel() }

    @objc func getPendingTransactions(_ call: CAPPluginCall) {
        guard let rawAccountId = call.getString("accountId"), let accountToken = UUID(uuidString: rawAccountId) else {
            call.reject("Entre na sua conta antes de verificar compras pendentes.")
            return
        }
        Task {
            var transactions: [[String: Any]] = []
            for await result in Transaction.unfinished {
                guard case .verified(let transaction) = result,
                      coachFitProductIds.contains(transaction.productID),
                      transaction.appAccountToken == accountToken else { continue }
                transactions.append(transactionDictionary(transaction))
            }
            call.resolve(["transactions": transactions])
        }
    }

    @objc func finishTransaction(_ call: CAPPluginCall) {
        guard let rawAccountId = call.getString("accountId"), let accountToken = UUID(uuidString: rawAccountId),
              let rawId = call.getString("transactionId"), let transactionId = UInt64(rawId) else {
            call.reject("Conta ou transação inválida.")
            return
        }
        Task {
            for await result in Transaction.unfinished {
                guard case .verified(let transaction) = result,
                      transaction.id == transactionId,
                      coachFitProductIds.contains(transaction.productID),
                      transaction.appAccountToken == accountToken else { continue }
                await transaction.finish()
                call.resolve(["finished": true])
                return
            }
            call.resolve(["finished": false])
        }
    }

    @objc func getProducts(_ call: CAPPluginCall) {
        let productIds = call.getArray("productIds", String.self) ?? []
        Task {
            do {
                let products = try await Product.products(for: productIds)
                let storefront = await Storefront.current
                var productInfo: [[String: Any]] = []
                for product in products {
                    productInfo.append(await productDictionary(product))
                }
                call.resolve([
                    "products": productInfo,
                    "storefrontCountryCode": storefront?.countryCode.uppercased() ?? ""
                ])
            } catch {
                call.reject("Não foi possível carregar os planos da App Store.", nil, error)
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"), !productId.isEmpty else {
            call.reject("Identificador do plano ausente.")
            return
        }

        guard let rawAccountId = call.getString("accountId"), let accountToken = UUID(uuidString: rawAccountId) else {
            call.reject("Entre na sua conta Coach Fit Pro antes de assinar pela App Store.")
            return
        }
        guard let expectedProductTerms = call.getObject("expectedProductTerms") else {
            call.reject("Atualize os preços da App Store antes de continuar. Nenhuma compra foi iniciada.")
            return
        }

        Task {
            do {
                guard let product = try await Product.products(for: [productId]).first else {
                    call.reject("Plano não encontrado na App Store.")
                    return
                }

                let storefront = await Storefront.current
                var currentProduct = await productDictionary(product)
                let storefrontCountryCode = storefront?.countryCode.uppercased() ?? ""
                currentProduct["storefrontCountryCode"] = storefrontCountryCode
                guard !purchaseTermsChanged(expectedProductTerms, currentProduct) else {
                    call.resolve([
                        "priceChanged": true,
                        "products": [currentProduct],
                        "storefrontCountryCode": storefrontCountryCode
                    ])
                    return
                }

                if await hasActiveCoachFitSubscriptionLinkedToAnotherAccount(accountToken) {
                    call.reject("Esta Apple ID já possui uma assinatura ativa do Coach Fit Pro que não está vinculada à conta do app conectada. Entre na conta usada originalmente ou fale com o suporte antes de tentar novamente. Nenhuma nova compra foi iniciada.", "apple_account_mismatch")
                    return
                }

                // Avoid asking Apple to purchase an entitlement that is already
                // active for this Coach Fit account, including grace-period access.
                if let entitlement = await currentEntitlement(for: productId, accountToken: accountToken) {
                    call.resolve([
                        "verified": true,
                        "purchased": true,
                        "cancelled": false,
                        "pending": false,
                        "alreadyActive": true,
                        "transaction": transactionDictionary(entitlement, currentEntitlement: true)
                    ])
                    return
                }

                // Introductory offers are applied by Apple automatically for
                // eligible Apple Accounts. appAccountToken binds our account;
                // it does not reset or override introductory-offer eligibility.
                // Purchase uses this same Product instance that matched the
                // terms shown in the app; Apple remains the final confirmation.
                switch try await product.purchase(options: [.appAccountToken(accountToken)]) {
                case .success(let verification):
                    switch verification {
                    case .verified(let transaction):
                        let transactionAccountToken = transaction.appAccountToken
                        guard transactionAccountToken != nil else {
                            call.reject("A App Store não vinculou esta transação à conta Coach Fit Pro conectada. O acesso não foi liberado; não tente comprar novamente e fale com o suporte.", "apple_account_token_missing")
                            return
                        }
                        guard transactionAccountToken == accountToken else {
                            call.reject("A assinatura retornada pela Apple está vinculada a outra conta Coach Fit Pro. O acesso não foi liberado; entre na conta usada originalmente ou fale com o suporte antes de outra tentativa.", "apple_account_token_mismatch")
                            return
                        }
                        guard transaction.productID == productId, transaction.revocationDate == nil else {
                            call.reject("A compra da Apple não corresponde ao plano selecionado ou foi revogada.")
                            return
                        }

                        // StoreKit currentEntitlements is authoritative when a
                        // subscription is in grace period or the purchase result
                        // carries an older transaction whose expiry has passed.
                        let expiry = transaction.expirationDate
                        if !(expiry.map { $0 > Date() } ?? false) {
                            guard let entitlement = await currentEntitlement(for: productId, accountToken: accountToken) else {
                                call.reject("A App Store não confirmou uma assinatura ativa para este plano. Atualize o status ou restaure a compra antes de tentar novamente.")
                                return
                            }
                            call.resolve([
                                "verified": true,
                                "purchased": true,
                                "cancelled": false,
                                "pending": false,
                                "alreadyActive": true,
                                "transaction": transactionDictionary(entitlement, currentEntitlement: true)
                            ])
                            return
                        }

                        call.resolve([
                            "verified": true,
                            "purchased": true,
                            "cancelled": false,
                            "pending": false,
                            "transaction": transactionDictionary(transaction)
                        ])
                    case .unverified(_, let error):
                        call.reject("A compra não pôde ser verificada.", nil, error)
                    }
                case .userCancelled:
                    call.resolve(["purchased": false, "cancelled": true, "pending": false])
                case .pending:
                    call.resolve(["purchased": false, "cancelled": false, "pending": true])
                @unknown default:
                    call.reject("A App Store retornou um estado de compra desconhecido.")
                }
            } catch {
                call.reject("Não foi possível concluir a compra pela App Store.", nil, error)
            }
        }
    }

    @objc func restorePurchases(_ call: CAPPluginCall) {
        guard let rawAccountId = call.getString("accountId"), UUID(uuidString: rawAccountId) != nil else {
            call.reject("Entre na sua conta Coach Fit Pro antes de restaurar compras.")
            return
        }
        Task {
            do {
                try await AppStore.sync()
                call.resolve(["restored": true])
            } catch {
                call.reject("Não foi possível restaurar as compras.", nil, error)
            }
        }
    }

    @objc func getEntitlements(_ call: CAPPluginCall) {
        let acceptedProductIds = Set(call.getArray("productIds", String.self) ?? [])
        guard let rawAccountId = call.getString("accountId"), let accountToken = UUID(uuidString: rawAccountId) else {
            call.reject("Identificador da conta Coach Fit Pro ausente.")
            return
        }
        Task {
            var entitlements: [[String: Any]] = []
            for await result in Transaction.currentEntitlements {
                guard case .verified(let transaction) = result else { continue }
                guard acceptedProductIds.isEmpty || acceptedProductIds.contains(transaction.productID) else { continue }
                guard transaction.appAccountToken == accountToken else { continue }
                guard !transaction.isUpgraded, transaction.revocationDate == nil else { continue }
                entitlements.append(entitlementDictionary(transaction))
            }
            call.resolve(["entitlements": entitlements])
        }
    }

    private func currentEntitlement(for productId: String, accountToken: UUID) async -> Transaction? {
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result,
                  transaction.productID == productId,
                  !transaction.isUpgraded,
                  transaction.revocationDate == nil else { continue }
            guard transaction.appAccountToken == accountToken else { continue }
            return transaction
        }
        return nil
    }

    private func productDictionary(_ product: Product) async -> [String: Any] {
        var value: [String: Any] = [
            "id": product.id,
            "displayName": product.displayName,
            "description": product.description,
            "displayPrice": product.displayPrice,
            "priceAmount": NSDecimalNumber(decimal: product.price).stringValue,
            "currencyCode": product.priceFormatStyle.currencyCode,
            "type": String(describing: product.type)
        ]
        if let subscription = product.subscription {
            value["subscriptionPeriodValue"] = subscription.subscriptionPeriod.value
            value["subscriptionPeriodUnit"] = Self.periodUnitName(subscription.subscriptionPeriod.unit)
            value["subscriptionGroupId"] = subscription.subscriptionGroupID
            if let offer = subscription.introductoryOffer {
                // StoreKit determines eligibility for the Apple Account and
                // subscription group. A listed offer is NOT proof of eligibility.
                let eligible = await subscription.isEligibleForIntroOffer
                value["introductoryOfferAvailable"] = true
                value["introductoryOfferEligible"] = eligible
                value["introductoryDisplayPrice"] = offer.displayPrice
                value["introductoryPriceAmount"] = Self.plainAmount(offer.price)
                value["introductoryPeriodCount"] = offer.periodCount
                value["introductoryPaymentMode"] = Self.paymentModeName(offer.paymentMode)
                value["introductoryPeriodValue"] = offer.period.value
                value["introductoryPeriodUnit"] = Self.periodUnitName(offer.period.unit)
            } else {
                value["introductoryOfferAvailable"] = false
                value["introductoryOfferEligible"] = false
                value["introductoryPriceAmount"] = ""
            }
        }
        return value
    }

    // Build 68: explicit names. String(describing:) on StoreKit structs is not a
    // contract; the JS layer compares these values with fixed tokens.
    private static func periodUnitName(_ unit: Product.SubscriptionPeriod.Unit) -> String {
        switch unit {
        case .day: return "day"
        case .week: return "week"
        case .month: return "month"
        case .year: return "year"
        @unknown default: return String(describing: unit)
        }
    }

    private static func paymentModeName(_ mode: Product.SubscriptionOffer.PaymentMode) -> String {
        if mode == .freeTrial { return "freeTrial" }
        if mode == .payUpFront { return "payUpFront" }
        if mode == .payAsYouGo { return "payAsYouGo" }
        return String(describing: mode)
    }

    // Plain dot-decimal string ("0", "49.90") without grouping or locale symbols.
    private static func plainAmount(_ amount: Decimal) -> String {
        let number = NSDecimalNumber(decimal: amount)
        return number.stringValue
    }

    private func purchaseTermsChanged(_ expected: JSObject, _ current: [String: Any]) -> Bool {
        let stringFields = [
            "id", "currencyCode", "storefrontCountryCode",
            "subscriptionPeriodUnit", "introductoryPaymentMode",
            "introductoryPeriodUnit"
        ]
        for key in stringFields {
            if (expected[key] as? String ?? "") != (current[key] as? String ?? "") { return true }
        }

        for key in ["priceAmount", "introductoryPriceAmount"] {
            let expectedRaw = expected[key] as? String ?? ""
            let currentRaw = current[key] as? String ?? ""
            if expectedRaw.isEmpty != currentRaw.isEmpty { return true }
            if !expectedRaw.isEmpty {
                let locale = Locale(identifier: "en_US_POSIX")
                guard let expectedAmount = Decimal(string: expectedRaw, locale: locale),
                      let currentAmount = Decimal(string: currentRaw, locale: locale),
                      expectedAmount == currentAmount else { return true }
            }
        }

        // Build 68: eligibility belongs to the Apple Account and can change
        // between the displayed quote and the purchase (Sandbox/TestFlight,
        // another device). It must not cancel a purchase: Apple charges the
        // account's own terms and the transaction is verified afterwards.
        let booleanFields = ["introductoryOfferAvailable"]
        for key in booleanFields {
            if (expected[key] as? Bool ?? false) != (current[key] as? Bool ?? false) { return true }
        }

        let numberFields = ["subscriptionPeriodValue", "introductoryPeriodValue", "introductoryPeriodCount"]
        for key in numberFields {
            let expectedValue = (expected[key] as? NSNumber)?.intValue ?? 0
            let currentValue = (current[key] as? NSNumber)?.intValue ?? 0
            if expectedValue != currentValue { return true }
        }
        return false
    }

    // Build 66: App Store review prompt from the in-app menu.
    @objc func requestReview(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let scene = self?.currentWindowScene() else {
                call.resolve(["shown": false])
                return
            }
            if #available(iOS 16.4, *) {
                Task { @MainActor in
                    StoreKit.AppStore.requestReview(in: scene)
                    call.resolve(["shown": true])
                }
            } else {
                SKStoreReviewController.requestReview(in: scene)
                call.resolve(["shown": true])
            }
        }
    }

    private func currentWindowScene() -> UIWindowScene? {
        if let scene = self.bridge?.viewController?.view.window?.windowScene { return scene }
        return UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first { $0.activationState == .foregroundActive }
    }

    private func hasActiveCoachFitSubscriptionLinkedToAnotherAccount(_ accountToken: UUID) async -> Bool {
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result,
                  coachFitProductIds.contains(transaction.productID),
                  transaction.appAccountToken != accountToken,
                  !transaction.isUpgraded,
                  transaction.revocationDate == nil else { continue }
            return true
        }
        return false
    }

    private func transactionDictionary(_ transaction: Transaction, currentEntitlement: Bool = false) -> [String: Any] {
        var value: [String: Any] = [
            "id": String(transaction.id),
            "originalId": String(transaction.originalID),
            "accountId": transaction.appAccountToken?.uuidString.lowercased() ?? "",
            "productId": transaction.productID,
            "purchaseDate": ISO8601DateFormatter().string(from: transaction.purchaseDate)
        ]
        if currentEntitlement {
            value["currentEntitlement"] = true
        }
        if let expirationDate = transaction.expirationDate {
            value["expirationDate"] = ISO8601DateFormatter().string(from: expirationDate)
        }
        // Never substitute Product.displayPrice for the signed transaction's
        // amount. StoreKit Decimal is in currency units, not JWS milliunits.
        if #available(iOS 17.2, *),
           let price = transaction.price, let currency = transaction.currency {
            value["transactionPrice"] = NSDecimalNumber(decimal: price).stringValue
            value["transactionCurrencyCode"] = currency.identifier
        }
        if transaction.offerType == .introductory {
            value["appliedOfferType"] = "introductory"
        } else if transaction.offerType == nil {
            value["appliedOfferType"] = "none"
        } else {
            value["appliedOfferType"] = "other"
        }
        return value
    }

    private func entitlementDictionary(_ transaction: Transaction) -> [String: Any] {
        // Entries come from Apple's currentEntitlements sequence, which includes
        // subscriptions that are subscribed or in grace period.
        let active = transaction.revocationDate == nil
        var value = transactionDictionary(transaction, currentEntitlement: active)
        value["active"] = active
        value["revoked"] = transaction.revocationDate != nil
        return value
    }
}
