// Instantane du calcul : joue calculateOptimalBlueprint sur 122 configurations
// deterministes (10 biomes x 12, plus 2 cas d'erreur) et ecrit les resultats en JSON.
// Sert a prouver qu'un changement (typage, montee de Vue...) ne modifie aucun score.
//
// Usage : node scripts/snapshot.mts <sortie.json> [racine du projet]
// Voir scripts/README.md pour la procedure avant / apres.
import type { CalculationOutcome, GameData, RainwaterType, SettlementConfig } from '../src/types/game.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [out, rootArg] = process.argv.slice(2)
if (!out)
  throw new Error('usage : node scripts/snapshot.mts <sortie.json> [racine du projet]')
const root = resolve(rootArg ?? join(dirname(fileURLToPath(import.meta.url)), '..'))

function load(file: string) {
  return JSON.parse(readFileSync(join(root, 'public/js/data', file), 'utf8'))
}
const data: GameData = {
  biomes: load('biomes.json'),
  species: load('species.json'),
  buildings: load('buildings.json'),
  recipes: load('recipes.json'),
  resources: load('resources.json'),
}
// Import dynamique : la racine peut designer une autre copie du projet.
const analyzer = await import(pathToFileURL(join(root, 'src/composables/useBlueprintAnalyzer.ts')).href)
const { calculateOptimalBlueprint } = analyzer.useBlueprintAnalyzer({ value: data }) as {
  calculateOptimalBlueprint: (config: SettlementConfig) => CalculationOutcome
}

const biomes = Object.keys(data.biomes)
const species = Object.keys(data.species)
const buildings = Object.keys(data.buildings)
const rains: RainwaterType[][] = [[], ['clearance'], ['drizzle', 'storm'], ['clearance', 'drizzle', 'storm']]

// Generateur pseudo-aleatoire deterministe : memes configurations a chaque execution.
let seed = 42
function rnd(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return seed / 2147483648
}
function pick<T>(items: readonly T[], count: number): T[] {
  const pool = [...items]
  const picked: T[] = []
  while (picked.length < count && pool.length > 0)
    picked.push(...pool.splice(Math.floor(rnd() * pool.length), 1))
  return picked
}

const emptyOptions = ['', '', '', '']
const cases: { config: SettlementConfig | string, result: CalculationOutcome }[] = []
for (const biome of biomes) {
  for (let k = 0; k < 12; k++) {
    const config: SettlementConfig = {
      biome,
      selectedSpecies: pick(species, 3),
      currentBuildings: pick(buildings, Math.floor(rnd() * 12)),
      availableRainwater: rains[k % rains.length] ?? [],
      blueprintOptions: k % 3 === 0 ? pick(buildings, 4) : emptyOptions,
    }
    cases.push({ config, result: calculateOptimalBlueprint(config) })
  }
}

// Cas d'erreur
const base = { currentBuildings: [], availableRainwater: [], blueprintOptions: emptyOptions }
cases.push({ config: 'deux especes', result: calculateOptimalBlueprint({ ...base, biome: biomes[0] ?? '', selectedSpecies: species.slice(0, 2) }) })
cases.push({ config: 'sans biome', result: calculateOptimalBlueprint({ ...base, biome: '', selectedSpecies: species.slice(0, 3) }) })

writeFileSync(out, JSON.stringify(cases, null, 1))
const total = cases.reduce((n, c) => n + (c.result.results?.length ?? 0), 0)
console.warn(`${cases.length} configurations, ${total} resultats`)
