import { createRoute } from 'honox/factory';

// Handler POST untuk mengupdate nilai diskon ke Database
export const POST = createRoute(async (c) => {
  try {
    const formData = await c.req.parseBody();
    const id = formData.id as string;
    const discount = parseInt(formData.discount_percent as string) || 0;

    await c.env.DB.prepare("UPDATE products SET discount_percent = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(discount, id)
      .run();

    return c.redirect('/admin/discounts?success=1');
  } catch (error) {
    return c.redirect('/admin/discounts?error=1');
  }
});

// Render UI Manager Diskon
export default createRoute(async (c) => {
  const db = c.env.DB;
  
  // FIX 1: Mengubah 'image_1' menjadi 'images_json' sesuai dengan skema database Anda
  const { results: products } = await db.prepare("SELECT id, name, price, discount_percent, images_json FROM products ORDER BY created_at DESC").all();
  
  const success = c.req.query('success');
  const formatIDR = (price: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(price);

  return c.render(
    <div class="p-10">
      <div class="flex justify-between items-center mb-8 border-b border-neutral-200 pb-4">
        <div>
          <h1 class="text-2xl font-serif italic tracking-widest uppercase">Discount Manager</h1>
          <p class="text-[10px] text-neutral-400 uppercase tracking-widest mt-1">Manage Sale Percentages for all products</p>
        </div>
      </div>

      {/* FIX 2: Menggunakan ternary untuk menghindari render angka 0 */}
      {success ? (
        <div class="bg-green-50 text-green-700 p-4 text-[10px] font-bold uppercase tracking-widest border border-green-200 mb-6">
          Discount applied successfully!
        </div>
      ) : null}

      <div class="bg-white border border-neutral-200 shadow-sm overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-neutral-50 border-b border-neutral-200 text-[9px] uppercase tracking-[0.2em] text-neutral-500">
              <th class="p-4 font-bold">Product Item</th>
              <th class="p-4 font-bold">Base Price</th>
              <th class="p-4 font-bold">Current Status</th>
              <th class="p-4 font-bold">Final Sale Price</th>
              <th class="p-4 font-bold text-right">Action</th>
            </tr>
          </thead>
          <tbody class="text-[11px] divide-y divide-neutral-100">
            {products.map((p: any) => {
              const currentDiscount = p.discount_percent || 0;
              const salePrice = p.price - (p.price * (currentDiscount / 100));
              
              // FIX 3: Memparsing images_json dengan aman untuk mengambil gambar pertama
              let displayImg = '/placeholder.png';
              try {
                const imgs = JSON.parse(p.images_json || '[]');
                if (imgs.length > 0) displayImg = imgs[0];
              } catch (e) {}

              return (
                <tr class="hover:bg-neutral-50 transition-colors">
                  <td class="p-4 flex items-center gap-4">
                    <img src={displayImg} class="w-12 h-12 object-cover border border-neutral-200" />
                    <span class="font-medium uppercase tracking-widest">{p.name}</span>
                  </td>
                  <td class="p-4 text-neutral-500">{formatIDR(p.price)}</td>
                  <td class="p-4">
                    {currentDiscount > 0 ? (
                      <span class="bg-red-100 text-red-600 font-bold px-2 py-1 text-[9px] uppercase tracking-widest rounded-sm">{currentDiscount}% OFF</span>
                    ) : (
                      <span class="text-neutral-400 uppercase tracking-widest text-[9px]">Normal Price</span>
                    )}
                  </td>
                  <td class="p-4 font-bold text-red-600">
                    {currentDiscount > 0 ? formatIDR(salePrice) : '-'}
                  </td>
                  <td class="p-4 text-right">
                    <form method="POST" class="flex items-center justify-end gap-2">
                      <input type="hidden" name="id" value={p.id} />
                      <input 
                        type="number" 
                        name="discount_percent" 
                        placeholder="%" 
                        value={currentDiscount} 
                        class="w-16 border border-neutral-300 p-2 text-center text-[10px] outline-none focus:border-black transition-colors"
                        min="0" max="99" 
                      />
                      <button type="submit" class="bg-black text-white px-4 py-2 text-[9px] font-bold uppercase tracking-widest hover:bg-neutral-800 transition shadow-md">Set</button>
                    </form>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>,
    { title: "Discount Manager | Admin" }
  );
});