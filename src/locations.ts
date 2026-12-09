// Provinces and their districts (Thai names), loaded on demand so the data stays out of the main bundle.

let cache: Promise<Record<string, string[]>> | null = null

export function loadLocations(): Promise<Record<string, string[]>> {
  cache ??= import('./data/thai-locations.json').then((m) => m.default as Record<string, string[]>)
  return cache
}
