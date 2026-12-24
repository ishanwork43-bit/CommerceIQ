import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from './models/User.js';

const tokenOptions = {
  issuer: 'commerceiq',
  audience: 'commerceiq-api',
  algorithms: ['HS256']
};

export function hasSafeSecret(secret) {
  return typeof secret === 'string' && secret.length >= 32 && !secret.includes('replace_with');
}

export async function authenticateUser(email, password) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user?.active || !(await bcrypt.compare(password, user.passwordHash))) return null;
  return { id: String(user._id), role: user.role, shopName: user.shopName, tokenVersion: user.tokenVersion };
}

export async function findAuthUser(id) {
  return User.findById(id).select('role active tokenVersion').lean();
}

export function createToken(user, secret) {
  return jwt.sign({ role: user.role, version: user.tokenVersion ?? 0 }, secret, {
    algorithm: 'HS256', expiresIn: '1h',
    issuer: tokenOptions.issuer, audience: tokenOptions.audience,
    subject: user.id
  });
}

export function verifyAccessToken(token, secret) {
  if (!hasSafeSecret(secret) || typeof token !== 'string') return null;
  try {
    const claims = jwt.verify(token, secret, tokenOptions);
    if (typeof claims.sub !== 'string' || !/^[a-f0-9]{24}$/i.test(claims.sub) ||
        !Number.isSafeInteger(claims.version) || typeof claims.exp !== 'number' || typeof claims.role !== 'string' || !claims.role) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

export function hasAccess(user, claims) {
  return user?.active === true && user.role === claims.role &&
    ['shopkeeper', 'superadmin'].includes(user.role) &&
    user.tokenVersion === claims.version;
}

export function requireUser(secret, findUser = findAuthUser) {
  return async (req, res, next) => {
    if (!hasSafeSecret(secret)) {
      return res.status(503).json({ error: 'Authentication is not configured.' });
    }

    const match = /^Bearer (\S+)$/i.exec(req.get('authorization') || '');
    if (!match) return res.status(401).json({ error: 'Authentication required.' });

    const claims = verifyAccessToken(match[1], secret);
    if (!claims) return res.status(401).json({ error: 'Invalid or expired token.' });

    // Recheck the account so deleted users and old role grants cannot authorize writes.
    const user = await findUser(claims.sub);
    if (!hasAccess(user, claims)) return res.status(403).json({ error: 'Access denied.' });

    res.set('Cache-Control', 'private, no-store');
    req.user = user;
    req.shopId = claims.sub;
    next();
  };
}
