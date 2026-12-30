const inRange = (lat: number, lng: number) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)

/** O ponto dentro de um link do Google Maps, do OpenStreetMap ou de "-19.93, -43.98" colado. */
export function parsePoint(text: string): { lat: number, lng: number } | null {
  const number = String.raw`(-?\d{1,3}\.\d+)`
  let decoded = text
  try {
    decoded = decodeURIComponent(text)
  }
  catch {
    // Um "%" solto: vale o texto como veio.
  }
  // `!3d…!4d…` é o lugar marcado; `@…` é só o centro da tela.
  for (const pattern of [`!3d${number}!4d${number}`, `[?&](?:q|query|ll|destination)=(?:loc:)?${number},\\s*${number}`, `mlat=${number}&mlon=${number}`, `@${number},${number}`, `#map=\\d+/${number}/${number}`, `^\\s*${number}\\s*[,; ]\\s*${number}\\s*$`]) {
    const found = decoded.match(new RegExp(pattern))
    if (!found) continue
    const [lat, lng] = [Number(found[1]), Number(found[2])]
    if (inRange(lat, lng)) return { lat, lng }
  }
  return null
}

export const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
