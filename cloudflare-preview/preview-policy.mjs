export function previewDecision(method, pathname) {
  if (method !== 'GET' && method !== 'HEAD') return 405;
  // Reject ambiguous path encodings and traversal before forwarding any request.
  if (pathname.includes('%') || pathname.includes('\\') || pathname.includes('//')) return 404;
  if (pathname === '/robots.txt') return 200;
  const fixed = ['/', '/products', '/compare', '/compare/wag02-vs-sporty', '/consult', '/guide/welfare-equipment', '/guide/copay', '/sitemap.xml', '/favicon.ico'];
  if (fixed.includes(pathname) || /^\/(?:products|categories)\/[a-z0-9-]+\/?$/.test(pathname) || /^\/_next\/static\/[a-zA-Z0-9_./-]+$/.test(pathname)) return 200;
  return 404;
}
