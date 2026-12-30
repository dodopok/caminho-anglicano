/**
 * Security headers middleware
 * Adds important security headers to all responses
 */
export default defineEventHandler((event) => {
  const headers = event.node.res
  const url = event.node.req.url || ''

  // Allow widget pages to be embedded in iframes
  if (url.startsWith('/widget/')) {
    // Skip X-Frame-Options for widget routes
  } else {
    // Prevent clickjacking attacks for non-widget routes
    headers.setHeader('X-Frame-Options', 'SAMEORIGIN')
  }

  // Prevent MIME type sniffing
  headers.setHeader('X-Content-Type-Options', 'nosniff')

  // Enable XSS protection (for older browsers)
  headers.setHeader('X-XSS-Protection', '1; mode=block')

  // Referrer policy
  headers.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')

  // Permissions policy (restrict features)
  // Allow geolocation for the localizador feature
  headers.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(self), interest-cohort=()',
  )

  // Strict Transport Security (HTTPS only)
  // Only enable in production with HTTPS
  if (process.env.NODE_ENV === 'production') {
    headers.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }

  // Content Security Policy
  // This is a basic CSP - you may need to adjust based on your needs
  const cspDirectives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://maps.googleapis.com https://maps.gstatic.com https://www.google.com https://www.gstatic.com https://fonts.googleapis.com https://www.instagram.com https://www.googletagmanager.com https://vercel.live https://va.vercel-scripts.com https://apis.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: https: blob:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://maps.googleapis.com https://*.supabase.co wss://*.supabase.co https://www.google-analytics.com https://vercel.live https://va.vercel-scripts.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.firebaseapp.com https://api.oficio.app https://tiles.openfreemap.org",
    "frame-src 'self' http://localhost:3000 https://caminhoanglicano.com.br https://www.google.com https://www.instagram.com https://accounts.google.com https://*.firebaseapp.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // Allow widget pages to be embedded anywhere
    url.startsWith('/widget/') ? "frame-ancestors *" : "frame-ancestors 'self'",
    'upgrade-insecure-requests',
  ]

  headers.setHeader('Content-Security-Policy', cspDirectives.join('; '))
})
