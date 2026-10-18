export function openStreetMapEmbedUrl(latitude: number, longitude: number): string {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    throw new RangeError("Invalid coordinates")
  }

  const span = 0.01
  const params = new URLSearchParams({
    bbox: [
      Math.max(-180, longitude - span),
      Math.max(-90, latitude - span),
      Math.min(180, longitude + span),
      Math.min(90, latitude + span),
    ].join(","),
    layer: "mapnik",
    marker: `${latitude},${longitude}`,
  })
  return `https://www.openstreetmap.org/export/embed.html?${params.toString()}`
}