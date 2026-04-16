import { sign, verify } from 'hono/jwt';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';

export const createToken = async (payload: any, secret: string) => {
  return await sign({ ...payload, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 }, secret, 'HS256');
};

export const verifyToken = async (token: string, secret: string) => {
  try {
    return await verify(token, secret, 'HS256');
  } catch (e) {
    return null;
  }
};

export const setAuthCookie = (c: any, token: string) => {
  setCookie(c, 'auth_token', token, { path: '/', httpOnly: true, secure: true, maxAge: 60 * 60 * 24 * 7 });
};

export const getAuthUser = async (c: any) => {
  const token = getCookie(c, 'auth_token');
  if (!token) return null;
  const secret = c.env.JWT_SECRET;
  if (!secret) return null;
  return await verifyToken(token, secret);
};

export const logoutUser = (c: any) => {
  deleteCookie(c, 'auth_token', { path: '/' });
};

// Simple password hashing (use bcrypt or PBKDF2 in production)
export const hashPassword = async (password: string) => {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};