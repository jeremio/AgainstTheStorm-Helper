// Forme des fichiers de public/js/data/*.json, chargés par useGameData.
// Les tableaux sont en lecture seule : les données sont exposées via readonly().

export type RainwaterType = 'clearance' | 'drizzle' | 'storm'

export interface Biome {
  name: string
  abundant_resources: readonly string[]
  common_resources: readonly string[]
  rare_resources: readonly string[]
  nodes: readonly string[]
  /** Un seul niveau en pratique : 'abundant', 'common' ou 'rare'. */
  fertile_soil: readonly string[]
}

export type BuildingCategory = 'production' | 'farming' | 'resource_acquisition' | 'housing' | 'service'

export interface Building {
  name: string
  /** Absente pour un bâtiment (advancedraincollector). */
  category?: BuildingCategory
  construction_cost: Readonly<Record<string, number>>
  /** Clés de recipes.json. */
  recipes: readonly string[]
  specialization_bonus?: readonly string[]
  rain_engine: RainwaterType | ''
  /** Clé de species.json, ou '' si le bâtiment n'est réservé à aucune espèce. */
  exclusivity: string
  service_type: readonly string[]
  workers?: number
}

export interface Ingredient {
  /** Ressources interchangeables. */
  options: readonly string[]
  /** Une quantité commune, ou une par option. */
  amount: number | readonly number[]
}

export interface Recipe {
  ingredients: readonly Ingredient[]
  output: { item: string, amount: number }
  production_time: number
  buildings: readonly string[]
}

export interface Species {
  name: string
  needs: readonly string[]
  specialization_bonus: readonly string[]
}

export interface Resource {
  value: string
}

export interface GameData {
  biomes: Record<string, Biome>
  species: Record<string, Species>
  buildings: Record<string, Building>
  recipes: Record<string, Recipe>
  resources: Record<string, Resource>
}

export type GameDataKey = keyof GameData

/** Réglages saisis dans SettlementConfiguration. */
export interface SettlementConfig {
  biome: string
  selectedSpecies: string[]
  currentBuildings: string[]
  availableRainwater: RainwaterType[]
  /** Quatre emplacements, '' quand l'emplacement est vide. */
  blueprintOptions: string[]
}

export interface AnalysisDetails {
  speciesBonus: number
  resourceAvailability: number
  needsFulfillment: number
  productionValue: number
  prerequisiteFulfillment: number
  existingFulfillment: number
  rainwaterBonus: number
  inheritBonus: number
  fertileSoilBonus: number
  /** Malus quand d'autres fermes occupent deja le sol fertile. */
  existingFarmPenalty?: number
  fertileUsefulnessScore: number
  isFarmUseless: number
  exclusivityCheck?: number
  serviceFulfillment?: number
  recipeBonus?: number
}

export interface BlueprintAnalysis {
  score: number
  /** Fragments HTML (<li>...) affichés par RecommendationsDisplay. */
  reasoning: string[]
  details: AnalysisDetails
}

export interface BlueprintResult extends BlueprintAnalysis {
  building: string
}

export type CalculationOutcome
  = | { results: BlueprintResult[], error?: undefined }
    | { error: string, results?: undefined }
