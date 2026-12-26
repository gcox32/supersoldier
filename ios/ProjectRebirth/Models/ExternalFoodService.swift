import Foundation

enum ExternalFoodService {
    private struct OffProductResponse: Decodable {
        let status: Int?
        let product: OffProduct?
    }

    private struct OffProduct: Decodable {
        let code: String?
        let productName: String?
        let brands: String?
        let servingSize: String?
        let servingQuantity: Double?
        let imageSmallUrl: String?
        let nutriments: OffNutriments?

        enum CodingKeys: String, CodingKey {
            case code, brands, nutriments
            case productName = "product_name"
            case servingSize = "serving_size"
            case servingQuantity = "serving_quantity"
            case imageSmallUrl = "image_small_url"
        }

        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            code = try? c.decode(String.self, forKey: .code)
            productName = try? c.decode(String.self, forKey: .productName)
            brands = try? c.decode(String.self, forKey: .brands)
            servingSize = try? c.decode(String.self, forKey: .servingSize)
            imageSmallUrl = try? c.decode(String.self, forKey: .imageSmallUrl)
            nutriments = try? c.decode(OffNutriments.self, forKey: .nutriments)
            if let d = try? c.decode(Double.self, forKey: .servingQuantity) {
                servingQuantity = d
            } else if let s = try? c.decode(String.self, forKey: .servingQuantity) {
                servingQuantity = Double(s)
            } else {
                servingQuantity = nil
            }
        }
    }

    private struct OffNutriments: Decodable {
        let kcal100g: Double?
        let kcalFallback: Double?
        let protein100g: Double?
        let carbs100g: Double?
        let fat100g: Double?
        let fiber100g: Double?

        enum CodingKeys: String, CodingKey {
            case kcal100g = "energy-kcal_100g"
            case kcalFallback = "energy-kcal"
            case protein100g = "proteins_100g"
            case carbs100g = "carbohydrates_100g"
            case fat100g = "fat_100g"
            case fiber100g = "fiber_100g"
        }
    }

    /// Checks local personal DB by barcode first, then queries Open Food Facts v2 API.
    static func lookupBarcode(_ barcode: String, existingFoods: [FoodItem]) async -> (food: FoodItem, fromCache: Bool)? {
        let clean = barcode.filter(\.isNumber)
        guard !clean.isEmpty else { return nil }

        if let local = existingFoods.first(where: { $0.barcode == clean }) {
            return (local, true)
        }

        guard let url = URL(string: "https://world.openfoodfacts.org/api/v2/product/\(clean).json?fields=code,product_name,brands,serving_size,serving_quantity,image_small_url,nutriments") else {
            return nil
        }

        do {
            let (raw, resp) = try await URLSession.shared.data(from: url)
            guard let http = resp as? HTTPURLResponse, (200...299).contains(http.statusCode) else { return nil }
            let decoded = try JSONDecoder().decode(OffProductResponse.self, from: raw)
            guard decoded.status == 1, let p = decoded.product,
                  let name = p.productName?.trimmingCharacters(in: .whitespacesAndNewlines), !name.isEmpty,
                  let n = p.nutriments else {
                return nil
            }

            let kcal = n.kcal100g ?? n.kcalFallback ?? 0
            let protein = n.protein100g ?? 0
            let carbs = n.carbs100g ?? 0
            let fat = n.fat100g ?? 0
            let fiber = n.fiber100g ?? 0
            guard kcal > 0 || (protein + carbs + fat) > 0 else { return nil }

            let id = "food-off-\(clean)"
            let now = nowISO()
            let grams = (p.servingQuantity ?? 0) >= 5 && (p.servingQuantity ?? 0) <= 1000 ? p.servingQuantity! : 100
            let srvLabel: String
            if let ss = p.servingSize?.trimmingCharacters(in: .whitespacesAndNewlines), !ss.isEmpty {
                srvLabel = "\(ss) (\(Int(grams.rounded()))g)"
            } else {
                srvLabel = "\(Int(grams.rounded()))g serving"
            }

            let food = FoodItem(
                id: id,
                name: name,
                aliases: [],
                brand: p.brands?.split(separator: ",").first.map { String($0).trimmingCharacters(in: .whitespaces) },
                category: "other",
                prepState: "prepared",
                barcode: clean,
                photoUrl: p.imageSmallUrl,
                source: "open_food_facts",
                externalId: clean,
                kcalPer100g: kcal.rounded(),
                proteinPer100g: (protein * 10).rounded() / 10,
                carbsPer100g: (carbs * 10).rounded() / 10,
                fatPer100g: (fat * 10).rounded() / 10,
                fiberPer100g: (fiber * 10).rounded() / 10,
                isFavorite: false,
                useCount: 0,
                lastUsedAt: nil,
                servings: [
                    FoodServing(id: "\(id)-srv-1", foodId: id, label: srvLabel, gramWeight: (grams * 10).rounded() / 10, isDefault: true)
                ],
                createdAt: now,
                updatedAt: now
            )
            return (food, false)
        } catch {
            return nil
        }
    }
}
