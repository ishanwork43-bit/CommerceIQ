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
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;
  return { id: String(user._id), role: user.role };
}

export async function findAuthUser(id) {
  return User.findById(id).select('role').lean();
}

export function createToken(user, secret) {
  return jwt.sign({ role: user.role }, secret, {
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
        typeof claims.exp !== 'number' || typeof claims.role !== 'string' || !claims.role) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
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
    if (!user) return res.status(403).json({ error: 'Access denied.' });

    req.user = user;
    req.tokenRole = claims.role;
    next();
  };
}

export function requireAdmin(req, res, next) {
  if (req.tokenRole !== 'admin' || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}
