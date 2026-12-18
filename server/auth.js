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
  return User.findById(id).lean();
}

export function createToken(user, secret) {
  return jwt.sign({ role: user.role }, secret, {
    algorithm: 'HS256', expiresIn: '1h',
    issuer: tokenOptions.issuer, audience: tokenOptions.audience,
    subject: user.id
  });
}

export function requireAdmin(secret, findUser = findAuthUser) {
  return async (req, res, next) => {
    if (!hasSafeSecret(secret)) {
      return res.status(503).json({ error: 'Authentication is not configured.' });
    }

    const match = /^Bearer (\S+)$/i.exec(req.get('authorization') || '');
    if (!match) return res.status(401).json({ error: 'Authentication required.' });

    let claims;
    try {
      claims = jwt.verify(match[1], secret, tokenOptions);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }

    if (claims.role !== 'admin' || typeof claims.sub !== 'string') {
      return res.status(403).json({ error: 'Admin access required.' });
    }

    try {
      // Checking the user on each request also revokes tokens for deleted accounts.
      const user = await findUser(claims.sub);
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required.' });
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
