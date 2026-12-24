const windowMs = 15 * 60 * 1000;
const maxAttempts = 5;

export function createLoginLimiter({ action = 'login', maxIps = 10000, now = Date.now } = {}) {
  const attemptsByIp = new Map();

  return (req, res, next) => {
    const time = now();
    const cutoff = time - windowMs;

    // The map is ordered by last accepted attempt, so expired IPs come first.
    for (const [ip, times] of attemptsByIp) {
      if (times.at(-1) > cutoff) break;
      attemptsByIp.delete(ip);
    }

    const ip = req.ip;
    const attempts = (attemptsByIp.get(ip) || []).filter(timestamp => timestamp > cutoff);
    if (attempts.length >= maxAttempts) {
      const seconds = Math.ceil((attempts[0] - cutoff) / 1000);
      res.set('Retry-After', String(seconds));
      return res.status(429).json({ error: 'Too many ' + action + ' attempts. Try again later.' });
    }
    if (!attempts.length && attemptsByIp.size >= maxIps) {
      // Keep active limits intact when the server is at capacity.
      return res.status(429).json({ error: 'Too many ' + action + ' attempts. Try again later.' });
    }

    attempts.push(time);
    attemptsByIp.delete(ip);
    attemptsByIp.set(ip, attempts);
    return next();
  };
}
