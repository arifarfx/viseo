import { createRoute } from 'honox/factory';

export const GET = createRoute(async (c) => {
  const db = c.env.DB;
  const orderId = c.req.param('id');

  if (!orderId) {
    return c.json({ success: false, message: 'Order ID is required' }, 400);
  }

  try {
    // Ambil order
    const order: any = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first();
    
    if (!order) {
      return c.json({ success: false, message: 'Order not found' }, 404);
    }

    // Ambil order items + Join ke tabel products untuk dapat nama dan foto (images_json)
    const itemsResult = await db.prepare(`
        SELECT 
            oi.id, 
            oi.quantity, 
            oi.price_at_purchase as price, 
            p.name as product_name, 
            p.images_json 
        FROM order_items oi
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?
    `).bind(orderId).all();

    // Parse images_json
    const items = (itemsResult.results || []).map((row: any) => {
        let imageUrl = '/placeholder.jpg';
        if (row.images_json) {
            try {
                const imgs = JSON.parse(row.images_json);
                if (Array.isArray(imgs) && imgs.length > 0) {
                    imageUrl = imgs[0];
                }
            } catch (e) {}
        }
        return {
            id: row.id,
            quantity: row.quantity,
            price: row.price,
            product_name: row.product_name || 'Unknown Product',
            product_image: imageUrl
        };
    });

    return c.json({
        success: true,
        order: order,
        items: items
    }, 200);

  } catch (error) {
    console.error('API Fetch Order Details Error:', error);
    return c.json({ success: false, message: 'Internal Server Error' }, 500);
  }
});
