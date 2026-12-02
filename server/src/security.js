// Who may talk to this server, and what the browser is told to do with the page.
//
// The app has no login: it is meant for one household on a home network. So the
// protection is "only the local network may connect" (isAllowedRemote) plus two
// checks that stop a *website* from using your own browser as a stepping stone to
// reach the app (isAllowedHost and isSameOrigin).

export function isPrivateIPv4(ip) {
  const m = ip.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a === 127) return true;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true; // link-local
  return false;
}

// The address of the device that connected (not what it claims in headers).
export function isAllowedRemote(remoteAddress) {
  if (!remoteAddress) return false;
  const ip = remoteAddress.replace(/^::ffff:/, '');
  if (ip === '::1' || ip === '127.0.0.1') return true;
  return isPrivateIPv4(ip);
}

// "DNS rebinding": a malicious site can point its own name (evil.example) at your
// home address, so your browser treats the app as part of that site. Such requests
// still carry the site's name in the Host header. Real visits use localhost, an IP
// address, your computer's name or a ".local" name, never a public domain.
export function isAllowedHost(hostHeader) {
  if (typeof hostHeader !== 'string' || hostHeader === '') return false;
  const host = hostHeader.startsWith('[')
    ? hostHeader.slice(0, hostHeader.indexOf(']') + 1) // "[::1]:4173" -> "[::1]"
    : hostHeader.replace(/:\d+$/, '');
  if (host === '[::1]') return true;
  const name = host.toLowerCase();
  if (isPrivateIPv4(name)) return true;
  if (name === 'localhost' || name.endsWith('.localhost') || name.endsWith('.local')) return true;
  // A bare computer name such as "DESKTOP-4F2A": no dots, not an address.
  return /^[a-z0-9-]+$/.test(name) && !/^\d+$/.test(name);
}

// A page on another site can make your browser send a POST to the app. Browsers
// label such a request with the sender's Origin, so for anything that changes
// something, an Origin that isn't this app itself is refused. Requests with no
// Origin (curl, scripts) pass: they are not a browser being steered by a website.
export function isSameOrigin(originHeader, hostHeader) {
  if (originHeader === undefined) return true;
  try {
    return new URL(originHeader).host.toLowerCase() === String(hostHeader ?? '').toLowerCase();
  } catch {
    return false; // "null" or garbage
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function guardRequest(req, res, next) {
  if (!isAllowedRemote(req.socket.remoteAddress)) {
    return res.status(403).send('Forbidden: this app only serves the local network.');
  }
  if (!isAllowedHost(req.headers.host)) {
    return res.status(403).send('Forbidden: open this app by localhost or its network address.');
  }
  if (!SAFE_METHODS.has(req.method) && !isSameOrigin(req.headers.origin, req.headers.host)) {
    return res.status(403).send('Forbidden: requests must come from this app\'s own page.');
  }
  next();
}

// Product pictures come from Rohlik's CDN, the welcome photo from Pexels and the
// font from Google Fonts. The page's own scripts use inline handlers, so inline
// scripts stay allowed; the rest closes doors the page never uses.
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: https://cdn.rohlik.cz https://images.pexels.com",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export function securityHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy': CONTENT_SECURITY_POLICY,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  next();
}
