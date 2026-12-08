import type { GameData, GameDataKey } from '../types/game.ts'
import { readonly, ref } from 'vue'

export function useGameData() {
  const gameData = ref<GameData>({
    biomes: {},
    species: {},
    buildings: {},
    recipes: {},
    resources: {},
  })

  const dataLoadStatus = ref<Record<GameDataKey, boolean>>({
    biomes: false,
    species: false,
    buildings: false,
    recipes: false,
    resources: false,
  })

  const error = ref<string | null>(null)

  async function loadJSON(filename: string): Promise<unknown> {
    // All data is in the public folder.
    // Use a relative path so it works on GitHub Pages (which is in a subfolder).
    const response = await fetch(`js/data/${filename}`)
    if (!response.ok) {
      throw new Error(`Failed to load ${filename}: ${response.statusText}`)
    }
    return await response.json()
  }

  async function loadGameData() {
    error.value = null
    try {
      const files: Record<GameDataKey, string> = {
        biomes: 'biomes.json',
        species: 'species.json',
        buildings: 'buildings.json',
        recipes: 'recipes.json',
        resources: 'resources.json',
      }

      const results = await Promise.allSettled(
        (Object.entries(files) as [GameDataKey, string][]).map(([key, filename]) =>
          loadJSON(filename).then(data => ({ key, data })),
        ),
      )

      results.forEach((result) => {
        if (result.status === 'fulfilled') {
          const { key, data } = result.value
          // Forme garantie par les fichiers du depot (voir types/game.ts), non verifiee a l'execution.
          gameData.value[key] = data as never
          dataLoadStatus.value[key] = true
          console.log(`✅ ${files[key]} loaded`)
        }
        else {
          console.error(`❌ Loading failed`, result.reason)
          error.value = result.reason instanceof Error ? result.reason.message : String(result.reason)
        }
      })
    }
    catch (err) {
      console.error('Error loading game data:', err)
      error.value = err instanceof Error ? err.message : String(err)
    }
  }

  return {
    gameData: readonly(gameData),
    dataLoadStatus: readonly(dataLoadStatus),
    error: readonly(error),
    loadGameData,
  }
}
