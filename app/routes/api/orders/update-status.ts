import { createRoute } from 'honox/factory';

export const POST = createRoute(async (c) => {
  try {
    const db = c.env.DB;
    
    // Parse JSON payload yang dikirim dari /admin/orders
    const body = await c.req.json();
    const id = body.id;
    const status = body.status;

    if (!id || !status) {
      return c.json({ success: false, message: 'Missing order ID or status parameter' }, 400);
    }

    // Melakukan proses update status ke database SQLite (D1)
    await db.prepare("UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(status, id)
      .run();

    return c.json({ success: true, message: 'Order status updated successfully' }, 200);

  } catch (error) {
    console.error('API Update Order Error:', error);
    return c.json({ success: false, message: 'Internal Server Error while updating order' }, 500);
  }
});