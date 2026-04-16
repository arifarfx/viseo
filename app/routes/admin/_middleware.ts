import { getAuthUser } from '../../utils/auth';

export default [
  async (c: any, next: any) => {
    // 1. Debugging: Cek apakah middleware terpanggil
    console.log("🔒 Middleware Admin Check:", c.req.path);

    // 2. Abaikan login agar tidak loop
    if (c.req.path === '/admin/login') {
      return await next();
    }

    const user = await getAuthUser(c);
    
    // 3. Debugging: Cek isi user yang terbaca dari cookie
    console.log("👤 User Data found:", user);

    if (!user || user.role !== 'admin') {
      console.log("⛔ Unauthorized: Redirecting to login...");
      return c.redirect('/admin/login');
    }

    console.log("✅ Authorized: Welcome Admin.");
    return await next();
  }
];