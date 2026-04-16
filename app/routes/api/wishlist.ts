import { createRoute } from 'honox/factory';
import { getAuthUser } from '../../utils/auth';

export const POST = createRoute(async (c) => {
  const db = c.env.DB;
  
  try {
    const authUser = await getAuthUser(c);
    if (!authUser || !authUser.id) {
      return c.json({ success: false, error: 'Silakan login terlebih dahulu (user_id tidak ditemukan)' }, 401);
    }

    const body = await c.req.json();
    const { product_id } = body;
    const user_id = authUser.id;

    // Validasi input
    if (!product_id) {
      return c.json({ success: false, error: 'product_id wajib diisi' }, 400);
    }

    // Cek apakah produk sudah ada di wishlist user ini
    const existing = await db.prepare("SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?").bind(user_id, product_id).first();

    if (existing) {
      // Jika sudah ada, hapus dari wishlist (Toggle OFF)
      await db.prepare("DELETE FROM wishlists WHERE user_id = ? AND product_id = ?").bind(user_id, product_id).run();
      return c.json({ success: true, message: 'Dihapus dari wishlist', is_wishlisted: false });
    } else {
      // Jika belum ada, masukkan ke wishlist (Toggle ON)
      const id = crypto.randomUUID();
      await db.prepare("INSERT INTO wishlists (id, user_id, product_id) VALUES (?, ?, ?)").bind(id, user_id, product_id).run();
      return c.json({ success: true, message: 'Ditambahkan ke wishlist', is_wishlisted: true });
    }
  } catch (error: any) {
    return c.json({ success: false, error: error.message }, 500);
  }
});