import { createRoute } from 'honox/factory';

export const POST = createRoute(async (c) => {
  try {
    const db = c.env.DB;
    
    const body = await c.req.json();
    const id = body.id;
    const tracking_number = body.tracking_number || null;
    const order_info = body.order_info || null;

    if (!id) {
      return c.json({ success: false, message: 'Missing order ID parameter' }, 400);
    }

    // Update tracking_number dan order_info
    await db.prepare("UPDATE orders SET tracking_number = ?, order_info = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(tracking_number, order_info, id)
      .run();

    return c.json({ success: true, message: 'Order info updated successfully' }, 200);

  } catch (error) {
    console.error('API Update Order Info Error:', error);
    return c.json({ success: false, message: 'Internal Server Error while updating order info' }, 500);
  }
});
