import { createRoute } from 'honox/factory';
import { getAuthUser, hashPassword } from '../../utils/auth';

export const POST = createRoute(async (c) => {
  const db = c.env.DB;
  const user = await getAuthUser(c);
  if (!user || user.role !== 'customer') return c.redirect('/login');

  const formData = await c.req.parseBody();
  const action = formData.action as string;

  if (action === 'update_profile') {
    await db.prepare("UPDATE users SET name = ?, phone = ?, address = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(formData.name, formData.phone, formData.address, user.id).run();
  } else if (action === 'change_password') {
    const newPass = await hashPassword(formData.new_password as string);
    await db.prepare("UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(newPass, user.id).run();
  }

  return c.redirect('/account?success=1');
});

export default createRoute(async (c) => {
  const db = c.env.DB;
  const authUser = await getAuthUser(c);
  if (!authUser || authUser.role !== 'customer') return c.redirect('/login');

  const tab = c.req.query('tab') || 'dashboard';

  const userRecord: any = await db.prepare("SELECT * FROM users WHERE id = ?").bind(authUser.id).first();
  const { results: orders } = await db.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC").bind(authUser.id).all();

  // Hitung Status Order untuk Dashboard
  const orderStats = { pending: 0, paid: 0, shipped: 0, completed: 0, canceled: 0 };
  orders.forEach((o: any) => {
    const s = (o.status || '').toUpperCase();
    if (s === 'PENDING') orderStats.pending++;
    else if (s === 'PAID') orderStats.paid++;
    else if (s === 'SHIPPED') orderStats.shipped++;
    else if (s === 'COMPLETED') orderStats.completed++;
    else if (s === 'CANCELED' || s === 'CANCELLED') orderStats.canceled++;
  });

  // Paginasi Orders
  const orderPage = parseInt(c.req.query('page') || '1', 10);
  const ordersPerPage = 5;
  const totalOrders = orders.length;
  const totalOrderPages = Math.ceil(totalOrders / ordersPerPage);
  const paginatedOrders = orders.slice((orderPage - 1) * ordersPerPage, orderPage * ordersPerPage);
  
  // Mengambil data Wishlists dengan JOIN ke tabel Products
  const { results: allWishlists } = await db.prepare(`
    SELECT w.id as wishlist_id, p.* FROM wishlists w 
    JOIN products p ON w.product_id = p.id 
    WHERE w.user_id = ? 
    ORDER BY w.created_at DESC
  `).bind(authUser.id).all();

  // Paginasi Wishlists
  const wishlistPage = parseInt(c.req.query('page') || '1', 10);
  const itemsPerPage = 10;
  const totalWishlists = allWishlists?.length || 0;
  const totalPages = Math.ceil(totalWishlists / itemsPerPage);
  const wishlists = allWishlists?.slice((wishlistPage - 1) * itemsPerPage, wishlistPage * itemsPerPage) || [];

  // Ambil Header & Footer Global dari Database
  let siteTitle = 'viseo Luxury';
  let headerData: any = {};
  let footerData: any = {};
  try {
    const storeSettingsRow: any = await db.prepare("SELECT config_json FROM store_settings WHERE id = 'GLOBAL'").first();
    if (storeSettingsRow && storeSettingsRow.config_json) siteTitle = JSON.parse(storeSettingsRow.config_json).site_title || 'viseo Luxury';
    const headerRow: any = await db.prepare("SELECT content_json FROM frontpage_widgets WHERE widget_type = 'header_widget' AND is_active = 1 ORDER BY id DESC LIMIT 1").first();
    const footerRow: any = await db.prepare("SELECT content_json FROM frontpage_widgets WHERE widget_type = 'footer_widget' AND is_active = 1 ORDER BY id DESC LIMIT 1").first();
    headerData = headerRow ? JSON.parse(headerRow.content_json || '{}') : {};
    footerData = footerRow ? JSON.parse(footerRow.content_json || '{}') : {};
    
    if (!headerData.menu || headerData.menu.length === 0) headerData.menu = [{ title: 'Shop', url: '/shop', columns: [] }];
    if (!footerData.columns || footerData.columns.length === 0) footerData.columns = [{ title: 'Company', links: [{ name: 'About Us', url: '/about' }] }];
  } catch(e) {}

  const formatIDR = (p: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(p || 0);

  return c.html(
    <html lang="en">
      <head>
        <title>My Account | {siteTitle}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <script src="https://cdn.tailwindcss.com"></script>
        <style dangerouslySetInnerHTML={{ __html: `
          @import url('https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400..900;1,400..900&family=Inter:wght@100..900&display=swap');
          body { font-family: 'Inter', sans-serif; background: #fafafa; margin: 0; overflow-x: hidden; }
          .font-serif { font-family: 'Bodoni Moda', serif; }
        `}} />
      </head>
      <body class="flex flex-col min-h-screen">
        
        {/* ================= HEADER GLOBAL ================= */}
        <header class="w-full bg-white z-[100] relative border-b border-neutral-100">
          <div class="max-w-[1200px] mx-auto px-6 py-4 flex justify-between items-center">
            <a href="/"><img src={headerData.logo_desktop || headerData.logo || '/logo.png'} style={{ width: '150px' }} class="object-contain" alt={siteTitle} /></a>
            <div class="flex gap-6 items-center">
              <span class="text-[10px] font-bold uppercase tracking-[0.2em] opacity-50">Welcome, {userRecord.name}</span>
              <a href="/logout" class="text-[9px] font-bold uppercase tracking-widest hover:text-red-500 transition border border-neutral-200 px-4 py-2">Sign Out</a>
            </div>
          </div>
        </header>

        <main class="flex-1 max-w-[1200px] mx-auto px-6 py-16 w-full flex flex-col md:flex-row gap-12">
          
          {/* STICKY MENU 1200PX */}
          <aside class="w-full md:w-64 flex-shrink-0 hidden md:block">
            <div class="sticky top-10 space-y-2 bg-white p-6 border border-neutral-100 shadow-sm">
              <h3 class="text-[9px] font-bold uppercase tracking-[0.4em] text-neutral-400 mb-6">Menu</h3>
              <a href="/account?tab=dashboard" class={`block text-[11px] font-bold uppercase tracking-widest py-3 border-b border-neutral-50 ${tab==='dashboard'?'text-black':'text-neutral-400 hover:text-black transition'}`}>Dashboard</a>
              <a href="/account?tab=orders" class={`block text-[11px] font-bold uppercase tracking-widest py-3 border-b border-neutral-50 ${tab==='orders'?'text-black':'text-neutral-400 hover:text-black transition'}`}>Order History</a>
              <a href="/account?tab=wishlists" class={`block text-[11px] font-bold uppercase tracking-widest py-3 border-b border-neutral-50 ${tab==='wishlists'?'text-black':'text-neutral-400 hover:text-black transition'}`}>Wishlists</a>
              <a href="/account?tab=settings" class={`block text-[11px] font-bold uppercase tracking-widest py-3 ${tab==='settings'?'text-black':'text-neutral-400 hover:text-black transition'}`}>Account Settings</a>
            </div>
          </aside>

          {/* KONTEN AREA */}
          <div class="flex-1 bg-white p-10 border border-neutral-100 shadow-sm">
            {c.req.query('success') && <div class="bg-green-50 text-green-700 text-[10px] font-bold uppercase tracking-widest p-4 mb-8 text-center border border-green-200">Updates saved successfully.</div>}

            {/* TAB: DASHBOARD */}
            {tab === 'dashboard' && (
              <div class="space-y-8">
                <h1 class="text-3xl font-serif italic uppercase tracking-widest">Dashboard</h1>
                <p class="text-[11px] text-neutral-500 leading-relaxed max-w-lg">Welcome to your private member area. Here you can track your recent orders, manage your shipping addresses, view your wishlists, and update your profile.</p>
                <div class="grid grid-cols-2 gap-6 pt-6 border-t border-neutral-100 mb-6">
                   <div class="p-6 bg-neutral-50 border border-neutral-100"><h4 class="text-[9px] font-bold uppercase tracking-widest opacity-40 mb-2">Total Orders</h4><span class="text-3xl font-serif">{orders.length}</span></div>
                   <div class="p-6 bg-neutral-50 border border-neutral-100"><h4 class="text-[9px] font-bold uppercase tracking-widest opacity-40 mb-2">Wishlisted Items</h4><span class="text-3xl font-serif">{totalWishlists}</span></div>
                </div>
                
                <h3 class="text-[10px] font-bold uppercase tracking-widest border-b border-neutral-100 pb-2 mt-8 mb-4">Order Status Breakdown</h3>
                <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
                   <div class="p-4 border border-neutral-100 text-center hover:bg-neutral-50 transition-colors"><div class="text-2xl font-serif italic mb-1">{orders.length}</div><div class="text-[8px] font-bold uppercase tracking-widest text-neutral-400">All Orders</div></div>
                   <div class="p-4 border border-orange-100 bg-orange-50/30 text-center hover:bg-orange-50 transition-colors"><div class="text-2xl font-serif italic mb-1 text-orange-600">{orderStats.pending}</div><div class="text-[8px] font-bold uppercase tracking-widest text-orange-400">Pending</div></div>
                   <div class="p-4 border border-green-100 bg-green-50/30 text-center hover:bg-green-50 transition-colors"><div class="text-2xl font-serif italic mb-1 text-green-600">{orderStats.paid}</div><div class="text-[8px] font-bold uppercase tracking-widest text-green-400">Paid</div></div>
                   <div class="p-4 border border-blue-100 bg-blue-50/30 text-center hover:bg-blue-50 transition-colors"><div class="text-2xl font-serif italic mb-1 text-blue-600">{orderStats.shipped}</div><div class="text-[8px] font-bold uppercase tracking-widest text-blue-400">Shipped</div></div>
                   <div class="p-4 border border-emerald-100 bg-emerald-50/30 text-center hover:bg-emerald-50 transition-colors"><div class="text-2xl font-serif italic mb-1 text-emerald-600">{orderStats.completed}</div><div class="text-[8px] font-bold uppercase tracking-widest text-emerald-400">Completed</div></div>
                   <div class="p-4 border border-red-100 bg-red-50/30 text-center hover:bg-red-50 transition-colors md:col-start-auto col-span-2 md:col-span-1"><div class="text-2xl font-serif italic mb-1 text-red-600">{orderStats.canceled}</div><div class="text-[8px] font-bold uppercase tracking-widest text-red-400">Canceled</div></div>
                </div>
              </div>
            )}

            {/* TAB: ORDER HISTORY */}
            {tab === 'orders' && (
              <div class="space-y-8">
                <h1 class="text-3xl font-serif italic uppercase tracking-widest">Order History</h1>
                {orders.length === 0 ? (
                  <p class="text-[11px] text-neutral-500 uppercase tracking-widest">You haven't placed any orders yet.</p>
                ) : (
                  <div class="space-y-6">
                    {paginatedOrders.map((o: any) => (
                      <div class="border border-neutral-100 p-8 flex flex-col md:flex-row justify-between items-center gap-6 hover:shadow-md transition group">
                        <div class="flex-1">
                          <button type="button" onclick={`window.viewOrderUser('${o.id}')`} class="block text-left group-hover:pl-2 transition-all">
                            <h4 class="text-[12px] font-bold uppercase tracking-widest mb-1">{o.id}</h4>
                            <p class="text-[9px] text-neutral-400 uppercase tracking-widest">{new Date(o.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })} • {o.payment_method || '101payasia'}</p>
                          </button>
                          
                          {/* Data Order JSON Disimpan di Attribut untuk Diakses Modal Tanpa Fetch Tambahan jika Memungkinkan (Optional/Fallback) */}
                          <div id={`order-data-[${o.id}]`} class="hidden" 
                               data-shipping={o.shipping_address}
                               data-payment={o.payment_method}
                               data-tracking={o.tracking_number}
                               data-info={o.order_info}
                               data-status={o.status}
                          ></div>
                        </div>
                        <div class="text-center md:text-right flex flex-col items-center md:items-end gap-3">
                          <p class="text-[14px] font-bold tracking-widest">{formatIDR(o.total_amount)}</p>
                          <span class={`text-[8px] font-bold uppercase tracking-widest px-3 py-1 border 
                            ${o.status === 'PAID' ? 'bg-green-50 text-green-600 border-green-200' : 
                              o.status === 'SHIPPED' ? 'bg-blue-50 text-blue-600 border-blue-200' :
                              o.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                              o.status === 'CANCELED' || o.status === 'CANCELLED' ? 'bg-red-50 text-red-600 border-red-200' :
                              'bg-orange-50 text-orange-600 border-orange-200'}`}>{o.status}</span>
                          
                          {o.status === 'PENDING' && o.payment_url && (
                            <a href={o.payment_url} target="_blank" class="bg-black text-white px-8 py-2.5 text-[9px] font-bold uppercase tracking-[0.3em] hover:bg-neutral-800 transition shadow-lg">Pay Now</a>
                          )}
                        </div>
                      </div>
                    ))}
                    
                    {/* Paginasi Orders */}
                    {totalOrderPages > 1 && (
                      <div class="flex justify-center items-center gap-2 pt-8">
                        {orderPage > 1 ? (
                          <a href={`/account?tab=orders&page=${orderPage - 1}`} class="px-4 py-2 border border-neutral-200 text-[10px] font-bold uppercase tracking-widest hover:border-black transition">Prev</a>
                        ) : (
                          <span class="px-4 py-2 border border-neutral-100 text-[10px] font-bold uppercase tracking-widest text-neutral-300 opacity-50 cursor-not-allowed">Prev</span>
                        )}

                        {Array.from({ length: totalOrderPages }, (_, i) => i + 1).map((p) => (
                          <a href={`/account?tab=orders&page=${p}`} class={`px-4 py-2 border ${p === orderPage ? 'border-black bg-black text-white' : 'border-neutral-200 hover:border-black transition'} text-[10px] font-bold uppercase tracking-widest`}>
                            {p}
                          </a>
                        ))}

                        {orderPage < totalOrderPages ? (
                          <a href={`/account?tab=orders&page=${orderPage + 1}`} class="px-4 py-2 border border-neutral-200 text-[10px] font-bold uppercase tracking-widest hover:border-black transition">Next</a>
                        ) : (
                          <span class="px-4 py-2 border border-neutral-100 text-[10px] font-bold uppercase tracking-widest text-neutral-300 opacity-50 cursor-not-allowed">Next</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB: WISHLISTS */}
            {tab === 'wishlists' && (
              <div class="space-y-8">
                <h1 class="text-3xl font-serif italic uppercase tracking-widest">My Wishlists</h1>
                {wishlists.length === 0 ? (
                  <p class="text-[11px] text-neutral-500 uppercase tracking-widest">You haven't added any items to your wishlist yet.</p>
                ) : (
                  <div class="space-y-8">
                    <div class="overflow-x-auto">
                      <table class="w-full text-left border-collapse min-w-[600px]">
                        <thead>
                          <tr class="border-b border-neutral-200 text-[10px] uppercase tracking-widest text-neutral-400">
                            <th class="py-4 font-bold w-12 text-center">No</th>
                            <th class="py-4 font-bold w-20">Thumbnail</th>
                            <th class="py-4 font-bold">Item</th>
                            <th class="py-4 font-bold text-right">Price</th>
                            <th class="py-4 font-bold w-16 text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {wishlists.map((w: any, idx: number) => {
                            const productImages = w.images_json ? JSON.parse(w.images_json) : [];
                            const itemNo = (wishlistPage - 1) * itemsPerPage + idx + 1;
                            return (
                              <tr class="border-b border-neutral-100 group hover:bg-neutral-50 transition-colors">
                                <td class="py-4 text-center text-[11px] font-bold text-neutral-400">{itemNo}</td>
                                <td class="py-4">
                                  <a href={`/shop/${w.slug}`} class="block w-[50px] h-[50px] bg-neutral-100 overflow-hidden border border-neutral-200">
                                    <img src={productImages[0] || '/placeholder.png'} class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt={w.name} />
                                  </a>
                                </td>
                                <td class="py-4">
                                  <a href={`/shop/${w.slug}`} class="block">
                                    <p class="text-[9px] font-bold text-neutral-400 uppercase tracking-[0.3em] mb-1">{w.brand}</p>
                                    <h3 class="text-[11px] font-bold uppercase tracking-widest text-black hover:text-neutral-500 transition-colors line-clamp-1">{w.name}</h3>
                                  </a>
                                </td>
                                <td class="py-4 text-right">
                                  <p class="text-[11px] font-bold tracking-widest">{formatIDR(w.price)}</p>
                                </td>
                                <td class="py-4 text-center">
                                  <a href={`/shop/${w.slug}`} class="inline-block p-2 text-neutral-400 hover:text-black hover:bg-neutral-200 rounded-full transition-all" aria-label="View Item">
                                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
                                  </a>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Paginasi */}
                    {totalPages > 1 && (
                      <div class="flex justify-center items-center gap-2 pt-8">
                        {wishlistPage > 1 ? (
                          <a href={`/account?tab=wishlists&page=${wishlistPage - 1}`} class="px-4 py-2 border border-neutral-200 text-[10px] font-bold uppercase tracking-widest hover:border-black transition">Prev</a>
                        ) : (
                          <span class="px-4 py-2 border border-neutral-100 text-[10px] font-bold uppercase tracking-widest text-neutral-300 opacity-50 cursor-not-allowed">Prev</span>
                        )}

                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                          <a href={`/account?tab=wishlists&page=${p}`} class={`px-4 py-2 border ${p === wishlistPage ? 'border-black bg-black text-white' : 'border-neutral-200 hover:border-black transition'} text-[10px] font-bold uppercase tracking-widest`}>
                            {p}
                          </a>
                        ))}

                        {wishlistPage < totalPages ? (
                          <a href={`/account?tab=wishlists&page=${wishlistPage + 1}`} class="px-4 py-2 border border-neutral-200 text-[10px] font-bold uppercase tracking-widest hover:border-black transition">Next</a>
                        ) : (
                          <span class="px-4 py-2 border border-neutral-100 text-[10px] font-bold uppercase tracking-widest text-neutral-300 opacity-50 cursor-not-allowed">Next</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB: ACCOUNT SETTINGS */}
            {tab === 'settings' && (
              <div class="space-y-12">
                <h1 class="text-3xl font-serif italic uppercase tracking-widest border-b border-neutral-100 pb-6">Account Settings</h1>
                
                <form method="post" class="space-y-6 max-w-lg">
                  <input type="hidden" name="action" value="update_profile" />
                  <h3 class="text-[11px] font-bold uppercase tracking-[0.3em]">Profile & Address</h3>
                  <div class="space-y-4">
                    <div class="space-y-2"><label class="text-[9px] font-bold uppercase tracking-widest text-neutral-400">Full Name</label><input type="text" name="name" value={userRecord.name} class="w-full border-b border-neutral-200 py-2 outline-none text-sm focus:border-black transition" /></div>
                    <div class="space-y-2"><label class="text-[9px] font-bold uppercase tracking-widest text-neutral-400">Phone</label><input type="text" name="phone" value={userRecord.phone || ''} class="w-full border-b border-neutral-200 py-2 outline-none text-sm focus:border-black transition" /></div>
                    <div class="space-y-2"><label class="text-[9px] font-bold uppercase tracking-widest text-neutral-400">Shipping Address (Default)</label><textarea name="address" rows={3} class="w-full border border-neutral-200 p-3 outline-none text-sm focus:border-black transition">{userRecord.address || ''}</textarea></div>
                    <button type="submit" class="bg-black text-white px-8 py-4 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-neutral-800 transition">Save Profile</button>
                  </div>
                </form>

                <form method="post" class="space-y-6 max-w-lg pt-12 border-t border-neutral-100">
                  <input type="hidden" name="action" value="change_password" />
                  <h3 class="text-[11px] font-bold uppercase tracking-[0.3em]">Change Password</h3>
                  <div class="space-y-4">
                    <div class="space-y-2"><label class="text-[9px] font-bold uppercase tracking-widest text-neutral-400">New Password</label><input type="password" name="new_password" required class="w-full border-b border-neutral-200 py-2 outline-none text-sm focus:border-black transition" /></div>
                    <button type="submit" class="bg-neutral-200 text-black px-8 py-4 text-[9px] font-bold uppercase tracking-[0.2em] hover:bg-neutral-300 transition">Update Password</button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </main>
        
        {/* MOBILE STICKY BOTTOM NAVIGATION (Hanya untuk Member Login & Mobile) */}
        <div class="md:hidden fixed bottom-0 left-0 w-full bg-white border-t border-neutral-100 shadow-[0_-5px_20px_rgba(0,0,0,0.05)] z-50 flex justify-between px-2 pt-2 pb-5">
          <a href="/account?tab=dashboard" class={`flex flex-col items-center justify-center w-1/4 gap-1 ${tab === 'dashboard' ? 'text-black' : 'text-neutral-400'}`}>
            <svg class="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" /></svg>
            <span class="text-[8px] font-bold uppercase tracking-widest leading-none">Dash</span>
          </a>
          <a href="/account?tab=orders" class={`flex flex-col items-center justify-center w-1/4 gap-1 ${tab === 'orders' ? 'text-black' : 'text-neutral-400'}`}>
            <svg class="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" /></svg>
            <span class="text-[8px] font-bold uppercase tracking-widest leading-none">Orders</span>
          </a>
          <a href="/account?tab=wishlists" class={`flex flex-col items-center justify-center w-1/4 gap-1 ${tab === 'wishlists' ? 'text-black' : 'text-neutral-400'}`}>
            <svg class="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" /></svg>
            <span class="text-[8px] font-bold uppercase tracking-widest leading-none">Wish</span>
          </a>
          <a href="/account?tab=settings" class={`flex flex-col items-center justify-center w-1/4 gap-1 ${tab === 'settings' ? 'text-black' : 'text-neutral-400'}`}>
            <svg class="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281zM12 15a3 3 0 100-6 3 3 0 000 6z" /></svg>
            <span class="text-[8px] font-bold uppercase tracking-widest leading-none">Settings</span>
          </a>
        </div>

        {/* ================= FOOTER GLOBAL ================= */}
        <footer class="w-full bg-black py-24 px-6 mt-auto">
          <div class="max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-20 text-left">
            {footerData.columns?.map((col: any) => (
              <div class="space-y-8">
                {col.image && (
                  <div class="mb-6">
                    <img 
                      src={col.image} 
                      class="h-10 md:h-12 object-contain brightness-0 invert" 
                      alt={col.title} 
                    />
                  </div>
                )}
                <h5 class="text-[11px] font-bold uppercase tracking-[0.4em] text-white">
                  {col.title}
                </h5>
                {col.text && (
                  <div 
                    class="text-[11px] leading-relaxed font-light max-w-[280px] text-white"
                    dangerouslySetInnerHTML={{ __html: col.text }}
                  />
                )}
                {col.links && col.links.length > 0 && (
                  <ul class="space-y-5">
                    {col.links.map((lnk: any) => (
                      <li>
                        <a 
                          href={lnk.url} 
                          class="text-[11px] uppercase tracking-[0.1em] hover:pl-2 transition-all block text-white"
                        >
                          {lnk.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          <div class="max-w-[1200px] mx-auto mt-24 pt-12 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-6">
             <span class="text-[11px] font-bold uppercase tracking-widest text-white">
               &copy; {new Date().getFullYear()} {siteTitle}.
             </span>
             <div class="flex gap-8 text-[11px] font-bold uppercase tracking-widest text-white">
               <a href="/terms" class="hover:opacity-50">Terms</a>
               <a href="/privacy" class="hover:opacity-50">Privacy</a>
             </div>
          </div>
        </footer>

        <script dangerouslySetInnerHTML={{ __html: `
          const formatIDR = (p) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(p || 0);

          window.viewOrderUser = async (orderId) => {
            let modal = document.getElementById('user-order-modal');
            if (!modal) {
              modal = document.createElement('div');
              modal.id = 'user-order-modal';
              modal.className = 'fixed inset-0 bg-black/50 z-[999] flex items-center justify-center opacity-0 pointer-events-none transition-opacity duration-300 p-4';
              modal.innerHTML = \`
                <div class="bg-white w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl scale-95 transition-transform duration-300" id="user-order-modal-content">
                  <div class="p-6 border-b flex justify-between items-center bg-neutral-50">
                    <div>
                      <h3 class="text-xl font-serif italic uppercase tracking-widest">Order Details</h3>
                      <p class="text-[10px] uppercase tracking-widest text-neutral-500 mt-1" id="modal-user-order-id"></p>
                    </div>
                    <button onclick="window.closeUserOrderModal()" class="text-neutral-400 hover:text-black transition">
                      <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                    </button>
                  </div>
                  
                  <div class="flex-1 overflow-y-auto p-6 md:p-8 space-y-8" id="modal-user-order-body">
                    <div class="flex justify-center py-10"><div class="w-8 h-8 border-2 border-black border-t-transparent rounded-full animate-spin"></div></div>
                  </div>
                  
                  <div class="p-6 border-t bg-neutral-50 flex justify-end">
                    <button onclick="window.closeUserOrderModal()" class="px-6 py-3 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-800 transition">Close</button>
                  </div>
                </div>
              \`;
              document.body.appendChild(modal);
            }

            modal.classList.remove('opacity-0', 'pointer-events-none');
            document.getElementById('user-order-modal-content').classList.remove('scale-95');
            document.getElementById('modal-user-order-id').innerText = '#' + orderId;
            document.getElementById('modal-user-order-body').innerHTML = '<div class="flex justify-center py-10"><div class="w-8 h-8 border-2 border-black border-t-transparent rounded-full animate-spin"></div></div>';

            const dataEl = document.getElementById('order-data-[' + orderId + ']');
            let shippingHTML = '<span class="italic text-neutral-400 text-[10px]">No Data</span>';
            let paymentMethod = 'N/A';
            let trackingNum = 'Pending...';
            let orderInfo = '';
            let orderStatus = '';

            if (dataEl) {
              const rawShipping = dataEl.getAttribute('data-shipping') || '';
              shippingHTML = rawShipping ? rawShipping.replace(/\\n/g, '<br/>') : shippingHTML;
              paymentMethod = dataEl.getAttribute('data-payment') || 'N/A';
              trackingNum = dataEl.getAttribute('data-tracking') || 'Pending...';
              orderInfo = dataEl.getAttribute('data-info') || '';
              orderStatus = dataEl.getAttribute('data-status') || '';
            }

            try {
              const res = await fetch('/api/orders/' + orderId);
              if (!res.ok) throw new Error('API Error');
              const data = await res.json();
              
              if(data.order.tracking_number) trackingNum = data.order.tracking_number;
              if(data.order.order_info) orderInfo = data.order.order_info;
              
              let itemsHtml = \`
                <table class="w-full text-left">
                  <thead class="border-b border-neutral-200">
                    <tr>
                      <th class="pb-3 text-[9px] font-bold uppercase tracking-widest text-neutral-400">Item</th>
                      <th class="pb-3 text-[9px] font-bold uppercase tracking-widest text-neutral-400 text-center">Qty</th>
                      <th class="pb-3 text-[9px] font-bold uppercase tracking-widest text-neutral-400 text-right">Price</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-neutral-100">
              \`;

              let subtotal = 0;
              if (data.items && data.items.length > 0) {
                data.items.forEach(item => {
                  const itemTotal = item.price * item.quantity;
                  subtotal += itemTotal;
                  itemsHtml += \`
                    <tr>
                      <td class="py-4">
                        <div class="flex items-center gap-4">
                          <img src="\${item.product_image || '/placeholder.jpg'}" class="w-12 h-16 object-cover bg-neutral-100" />
                          <div>
                            <p class="text-[11px] font-bold uppercase tracking-widest line-clamp-1">\${item.product_name}</p>
                          </div>
                        </div>
                      </td>
                      <td class="py-4 text-center text-[11px] font-bold">\${item.quantity}</td>
                      <td class="py-4 text-right text-[11px] font-bold tracking-widest">\${formatIDR(itemTotal)}</td>
                    </tr>
                  \`;
                });
              } else {
                itemsHtml += \`<tr><td colspan="3" class="py-6 text-center text-[10px] text-neutral-400 uppercase tracking-widest">No items found</td></tr>\`;
              }

              itemsHtml += \`
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colspan="2" class="pt-6 text-right text-[10px] uppercase tracking-widest text-neutral-500">Total Amount</td>
                      <td class="pt-6 text-right text-sm font-bold tracking-widest text-black">\${formatIDR(subtotal)}</td>
                    </tr>
                  </tfoot>
                </table>
              \`;

              const fullHtml = \`
                <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div class="md:col-span-2 space-y-6">
                    <div>
                      <div class="flex items-center justify-between border-b pb-2 mb-4">
                        <h4 class="text-[10px] font-bold uppercase tracking-[0.3em]">Order Items</h4>
                        <span class="text-[9px] font-bold uppercase tracking-widest px-2 py-1 border bg-neutral-100">\${orderStatus}</span>
                      </div>
                      \${itemsHtml}
                    </div>
                    
                    \${orderInfo ? \`
                    <div class="p-4 bg-orange-50 border border-orange-100">
                      <h4 class="text-[9px] font-bold uppercase tracking-[0.3em] text-orange-800 mb-2">Message from Admin</h4>
                      <p class="text-[11px] leading-loose tracking-widest text-orange-900">\${orderInfo.replace(/\\n/g, '<br/>')}</p>
                    </div>
                    \` : ''}
                  </div>
                  
                  <div class="space-y-8 bg-neutral-50 p-6">
                    <div>
                      <h4 class="text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400 mb-3">Shipping Details</h4>
                      <p class="text-[11px] leading-loose tracking-widest">\${shippingHTML}</p>
                    </div>
                    
                    <div>
                      <h4 class="text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400 mb-3">Payment Info</h4>
                      <p class="text-[11px] uppercase tracking-widest font-bold border border-black inline-block px-3 py-1">\${paymentMethod}</p>
                    </div>

                    <div class="pt-4 border-t border-neutral-200">
                      <h4 class="text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400 mb-2">Tracking Number</h4>
                      <span class="text-[12px] font-mono tracking-widest font-bold bg-white border border-neutral-200 p-2 block text-center">\${trackingNum}</span>
                    </div>
                  </div>
                </div>
              \`;
              
              document.getElementById('modal-user-order-body').innerHTML = fullHtml;

            } catch (e) {
              document.getElementById('modal-user-order-body').innerHTML = '<div class="text-center py-10 text-red-500 text-[10px] uppercase font-bold tracking-widest">Failed to load order details</div>';
            }
          };

          window.closeUserOrderModal = () => {
            const modal = document.getElementById('user-order-modal');
            if (modal) {
              modal.classList.add('opacity-0', 'pointer-events-none');
              document.getElementById('user-order-modal-content').classList.add('scale-95');
            }
          };
        `}} />
      </body>
    </html>
  );
});