import { createRoute } from 'honox/factory';

export const POST = createRoute(async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');

  try {
    // 1. CEK KEAMANAN: Pastikan tidak ada produk yang masih menggunakan kategori ini
    const productCheck: any = await db.prepare("SELECT COUNT(*) as total FROM products WHERE category_id = ?").bind(id).first();
    
    // 2. CEK KEAMANAN: Pastikan kategori ini tidak memiliki sub-kategori (parent_id)
    const childCheck: any = await db.prepare("SELECT COUNT(*) as total FROM categories WHERE parent_id = ?").bind(id).first();

    if (productCheck.total > 0 || childCheck.total > 0) {
      return c.html(
        <div style="padding: 50px; text-align: center; font-family: sans-serif;">
          <h1 style="color: red; font-size: 24px;">Gagal Menghapus Kategori</h1>
          <p style="color: #666; margin-top: 10px;">
            Kategori ini tidak dapat dihapus karena masih ada <strong>{productCheck.total} produk</strong> 
            atau <strong>{childCheck.total} sub-kategori</strong> yang terhubung.
          </p>
          <br/>
          <a href="/admin/categories" style="display: inline-block; padding: 10px 20px; background: black; color: white; text-decoration: none; font-size: 12px; text-transform: uppercase; letter-spacing: 2px;">
            Kembali
          </a>
        </div>
      , 400);
    }

    // 3. Jika aman, jalankan penghapusan kategori di D1
    await db.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
    
    // Redirect kembali ke halaman manajemen kategori
    return c.redirect('/admin/categories');
    
  } catch (err: any) {
    return c.html(
      <div style="padding: 50px; text-align: center; font-family: sans-serif;">
        <h1 style="color: red; font-size: 24px;">Terjadi Kesalahan Server</h1>
        <p style="color: #666; margin-top: 10px;">{err.message}</p>
        <br/>
        <a href="/admin/categories" style="display: inline-block; padding: 10px 20px; background: black; color: white; text-decoration: none; font-size: 12px; text-transform: uppercase; letter-spacing: 2px;">
          Kembali
        </a>
      </div>
    , 500);
  }
});