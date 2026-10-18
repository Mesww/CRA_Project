export function isValidGoogleMapsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048 || value.trim() !== value) return false
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase()
    const regularHost = ['google.com', 'google.co.th'].some((domain) =>
      host === domain || host === `maps.${domain}` || host === `www.${domain}`,
    )
    return url.protocol === 'https:' && !url.username && !url.password && (
      (regularHost && url.pathname.toLowerCase().startsWith('/maps')) ||
      (host === 'maps.app.goo.gl' && url.pathname !== '/') ||
      (host === 'goo.gl' && url.pathname.toLowerCase().startsWith('/maps'))
    )
  } catch { return false }
}
