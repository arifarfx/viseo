import { createRoute } from 'honox/factory';

export default createRoute(async (c) => {
  const db = c.env.DB;
  const parentSlug = c.req.param('parent');

  // 1. FETCH PARENT CATEGORY
  const parentCategory: any = await db.prepare("SELECT id, name, slug FROM categories WHERE slug = ? AND parent_id IS NULL").bind(parentSlug).first();

  if (!parentCategory) {
    return c.html(<div class="p-20 text-center"><h1>404 - Category Not Found</h1><a href="/shop">Back to Shop</a></div>, 404);
  }

  // 2. FETCH SUB-CATEGORIES (Untuk keperluan filter atau query)
  const childCategoriesRaw: any = await db.prepare("SELECT id FROM categories WHERE parent_id = ?").bind(parentCategory.id).all();
  const childIds = (childCategoriesRaw.results || []).map((cat: any) => cat.id);
  const allCategoryIds = [parentCategory.id, ...childIds];

  // 3. FILTER PARAMS
  const url = new URL(c.req.url);
  const selectedBrands = url.searchParams.getAll('brand');
  const selectedColors = url.searchParams.getAll('color');
  const minPrice = url.searchParams.get('min_price') || '';
  const maxPrice = url.searchParams.get('max_price') || '';
  const sort = url.searchParams.get('sort') || 'newest';
  const hideSoldout = url.searchParams.get('hide_soldout') === 'true';

  // 4. FETCH BRANDS & COLORS (Hanya yang relevan dengan kategori ini)
  const placeholders = allCategoryIds.map(() => '?').join(',');
  const brandsRaw: any = await db.prepare(`SELECT DISTINCT brand FROM products WHERE category_id IN (${placeholders}) AND brand IS NOT NULL AND brand != '' ORDER BY brand ASC`).bind(...allCategoryIds).all();
  const colorsRaw: any = await db.prepare(`SELECT DISTINCT color FROM products WHERE category_id IN (${placeholders}) AND color IS NOT NULL AND color != '' ORDER BY color ASC`).bind(...allCategoryIds).all();
  
  // 5. BUILD PRODUCT QUERY
  let query = `SELECT p.* FROM products p WHERE p.category_id IN (${placeholders}) AND p.is_active = 1`;
  let params: any[] = [...allCategoryIds];

  if (selectedBrands.length > 0) {
    const bPlaceholders = selectedBrands.map(() => '?').join(',');
    query += ` AND p.brand IN (${bPlaceholders})`;
    params.push(...selectedBrands);
  }
  if (selectedColors.length > 0) {
    const cPlaceholders = selectedColors.map(() => '?').join(',');
    query += ` AND p.color IN (${cPlaceholders})`;
    params.push(...selectedColors);
  }
  if (minPrice) { query += " AND p.price >= ?"; params.push(Number(minPrice)); }
  if (maxPrice) { query += " AND p.price <= ?"; params.push(Number(maxPrice)); }
  if (hideSoldout) { query += " AND p.stock > 0"; }

  if (sort === 'price_asc') query += " ORDER BY p.price ASC";
  else if (sort === 'price_desc') query += " ORDER BY p.price DESC";
  else query += " ORDER BY p.created_at DESC";

  const { results: productsByCategory } = await db.prepare(query).bind(...params).all();

  // 6. FETCH GLOBAL DATA (Header/Footer)
  let siteTitle = 'viseo Luxury';
  let headerData: any = {};
  let footerData: any = {};
  try {
    const settings: any = await db.prepare("SELECT config_json FROM store_settings WHERE id = 'GLOBAL'").first();
    if (settings) siteTitle = JSON.parse(settings.config_json).store_name || siteTitle;
    const hRow: any = await db.prepare("SELECT content_json FROM frontpage_widgets WHERE widget_type = 'header_widget' AND is_active = 1 LIMIT 1").first();
    const fRow: any = await db.prepare("SELECT content_json FROM frontpage_widgets WHERE widget_type = 'footer_widget' AND is_active = 1 LIMIT 1").first();
    headerData = hRow ? JSON.parse(hRow.content_json) : {};
    footerData = fRow ? JSON.parse(fRow.content_json) : {};
  } catch(e) {}

  const formatIDR = (p: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(p || 0);

  return c.html(
    <html lang="en">
      <head>
        <meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{parentCategory.name} | {siteTitle}</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <style dangerouslySetInnerHTML={{ __html: `
          @import url('https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400..900;1,400..900&family=Inter:wght@100..900&display=swap');
          body { font-family: 'Inter', sans-serif; background: white; color: #1a1a1a; margin: 0; overflow-x: hidden; }
          .font-serif { font-family: 'Bodoni Moda', serif; }
          .nav-link { position: relative; padding-bottom: 4px; }
          .nav-link::after { content: ''; position: absolute; width: 0; height: 1.5px; bottom: 0; left: 0; background-color: #D4AF37; transition: width 0.3s ease; }
          .nav-link:hover::after { width: 100%; }
          .overlay-fade { opacity: 0; visibility: hidden; transition: all 0.5s ease; display: none; }
          .overlay-visible { opacity: 1 !important; visibility: visible !important; display: block !important; }
          .drawer-transform { transform: translateX(100%); transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1); }
          .drawer-open { transform: translateX(0) !important; }
          #main-header.is-scrolled .original-top-bar { display: none !important; }
          #main-header.is-scrolled .main-bar-content { padding-top: 10px !important; padding-bottom: 10px !important; grid-template-columns: auto 1fr !important; }
          #main-header.is-scrolled .search-container, #main-header.is-scrolled .icons-container { display: none !important; }
          #main-header.is-scrolled .logo-container { justify-content: flex-start !important; }
          #main-header.is-scrolled .logo-img { width: 130px !important; }
          .scrolled-announcement { display: none; }
          #main-header.is-scrolled .scrolled-announcement { display: flex !important; justify-content: flex-end; align-items: center; }
        `}} />
      </head>
      <body>
        <header id="main-header" class="w-full bg-white z-[100] sticky top-0 border-b border-neutral-100 shadow-sm transition-all duration-300">
          <div class="original-top-bar w-full border-b border-neutral-50 py-2 hidden md:block">
            <div class="max-w-[1200px] mx-auto px-6 flex justify-end">
              <span class="text-[9px] tracking-[0.3em] text-neutral-400 uppercase">{headerData.top_bar_text || "World-Class Trust"}</span>
            </div>
          </div>
          <div class="main-bar-content max-w-[1200px] mx-auto px-6 py-6 hidden md:grid grid-cols-3 items-center transition-all duration-300">
            <div class="search-container">
              <form action="/shop" method="GET" class="flex items-center gap-2 group w-fit">
                <input type="text" name="search" placeholder="SEARCH..." class="text-[10px] font-bold uppercase tracking-[0.2em] outline-none border-b border-transparent focus:border-black bg-transparent w-24 focus:w-40 transition-all placeholder-neutral-400 group-hover:placeholder-black" />
              </form>
            </div>
            <div class="logo-container flex justify-center transition-all duration-300">
              <a href="/"><img src={headerData.logo_desktop || '/logo.png'} style={{ width: headerData.logo_width_desktop || '200px' }} class="logo-img object-contain transition-all duration-300" alt={siteTitle} /></a>
            </div>
            <div class="icons-container flex justify-end items-center gap-8">
              <a href="/login" class="text-[10px] font-bold uppercase tracking-[0.2em]">Sign In</a>
              <button id="cart-trigger-desktop" class="relative">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-width="1.2" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" /></svg>
                <span class="cart-badge absolute -top-1 -right-2 bg-black text-white text-[7px] w-4 h-4 flex items-center justify-center rounded-full font-bold">0</span>
              </button>
            </div>
            <div class="scrolled-announcement"><span class="text-[9px] tracking-[0.3em] text-neutral-400 uppercase">{headerData.top_bar_text}</span></div>
          </div>
          <div class="w-full border-y-[2px] border-neutral-200 hidden md:block">
            <div class="max-w-[1200px] mx-auto px-6 flex justify-start items-center h-[36px] gap-12 relative">
              {headerData.menu?.map((cat: any) => (
                <a href={cat.url} class="text-[10px] font-bold tracking-[0.2em] nav-link hover:text-[#D4AF37] transition-colors" dangerouslySetInnerHTML={{ __html: cat.title }} />
              ))}
            </div>
          </div>
        </header>
		<main class="flex-1 max-w-[1200px] mx-auto px-6 mt-16 pb-24 w-full">
          {/* Judul Kategori */}
          <div class="flex flex-col md:flex-row justify-between items-center md:items-end mb-12 border-b border-neutral-100 pb-8 gap-4 text-center md:text-left">
            <div>
              <p class="text-[9px] uppercase tracking-[0.4em] text-neutral-400 mb-2">Collection</p>
              <h1 class="text-4xl font-serif italic uppercase tracking-widest leading-none">{parentCategory.name}</h1>
            </div>
            <span class="text-[10px] font-bold uppercase tracking-[0.3em] opacity-50">{productsByCategory.length} Items</span>
          </div>
          
          <div class="flex flex-col lg:flex-row gap-12">
            {/* SIDEBAR FILTER */}
            <aside class="w-full lg:w-64 flex-shrink-0">
              <form method="GET" action={"/shop/" + parentSlug} class="space-y-6 sticky top-32">
                <div class="flex justify-between items-center border-b border-black pb-3">
                  <span class="text-[10px] font-bold uppercase tracking-[0.3em]">Filters</span>
                  <a href={"/shop/" + parentSlug} class="text-[9px] uppercase tracking-widest text-neutral-400 hover:text-black transition-colors">Clear All</a>
                </div>

                {/* Filter Designer / Brand */}
                {brands.length > 0 && (
                  <details class="group/details [&_summary::-webkit-details-marker]:hidden border-b border-neutral-100 pb-3" open>
                    <summary class="flex items-center justify-between cursor-pointer list-none">
                      <h4 class="text-[10px] font-bold uppercase tracking-widest text-neutral-800">Designers</h4>
                      <span class="transition group-open/details:rotate-180 text-neutral-400">
                        <svg fill="none" height="12" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" width="12"><path d="M6 9l6 6 6-6"></path></svg>
                      </span>
                    </summary>
                    <div class="space-y-3 pt-4 pb-2 max-h-48 overflow-y-auto no-scrollbar">
                      {brands.map((b: any) => (
                        <label class="flex items-center gap-3 cursor-pointer group">
                          <input type="checkbox" name="brand" value={b.brand} checked={selectedBrands.includes(b.brand)} class="appearance-none w-3.5 h-3.5 border border-neutral-400 checked:border-black checked:bg-black transition-colors relative after:content-[''] after:absolute after:hidden checked:after:block after:left-[4px] after:top-[1px] after:w-[4px] after:h-[8px] after:border-solid after:border-white after:border-r-[1.5px] after:border-b-[1.5px] after:rotate-45" />
                          <span class="text-[10px] uppercase tracking-widest text-neutral-500 group-hover:text-black transition-colors">{b.brand}</span>
                        </label>
                      ))}
                    </div>
                  </details>
                )}

                {/* Filter Color */}
                {colors.length > 0 && (
                  <details class="group/details [&_summary::-webkit-details-marker]:hidden border-b border-neutral-100 pb-3">
                    <summary class="flex items-center justify-between cursor-pointer list-none">
                      <h4 class="text-[10px] font-bold uppercase tracking-widest text-neutral-800">Color</h4>
                      <span class="transition group-open/details:rotate-180 text-neutral-400">
                        <svg fill="none" height="12" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" width="12"><path d="M6 9l6 6 6-6"></path></svg>
                      </span>
                    </summary>
                    <div class="space-y-3 pt-4 pb-2 max-h-40 overflow-y-auto no-scrollbar">
                      {colors.map((c: any) => (
                        <label class="flex items-center gap-3 cursor-pointer group">
                          <input type="checkbox" name="color" value={c.color} checked={selectedColors.includes(c.color)} class="appearance-none w-3.5 h-3.5 border border-neutral-400 checked:border-black checked:bg-black transition-colors relative after:content-[''] after:absolute after:hidden checked:after:block after:left-[4px] after:top-[1px] after:w-[4px] after:h-[8px] after:border-solid after:border-white after:border-r-[1.5px] after:border-b-[1.5px] after:rotate-45" />
                          <span class="text-[10px] uppercase tracking-widest text-neutral-500 group-hover:text-black transition-colors">{c.color}</span>
                        </label>
                      ))}
                    </div>
                  </details>
                )}

                <div class="space-y-5 pt-2">
                  <select name="sort" class="w-full border border-neutral-200 p-3 outline-none text-[9px] font-bold uppercase tracking-[0.2em] bg-white cursor-pointer focus:border-black transition-colors">
                    <option value="newest" selected={sort === 'newest'}>Newest Arrivals</option>
                    <option value="price_asc" selected={sort === 'price_asc'}>Price: Low to High</option>
                    <option value="price_desc" selected={sort === 'price_desc'}>Price: High to Low</option>
                  </select>
                  <button type="submit" class="w-full bg-black text-white text-[9px] font-bold uppercase tracking-[0.3em] py-4 hover:bg-neutral-800 transition shadow-sm">Apply Filters</button>
                </div>
              </form>
            </aside>

            {/* PRODUCT GRID */}
            <div class="flex-1">
              {productsByCategory.length === 0 ? (
                <div class="text-center py-24 border border-neutral-100 bg-neutral-50/50">
                  <p class="text-[11px] uppercase tracking-widest text-neutral-400">No products found in this category.</p>
                </div>
              ) : (
                <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-12">
                  {productsByCategory.map((p: any) => {
                    let imgs = []; try { imgs = JSON.parse(p.images_json || '[]'); } catch(e){}
                    const displayImg = imgs.length > 0 ? imgs[0] : '/placeholder.png';
                    const hasDiscount = Boolean(p.discount_percent && p.discount_percent > 0);
                    const finalPrice = hasDiscount ? p.price - (p.price * (p.discount_percent / 100)) : p.price;
                    const isSoldOut = p.stock <= 0;

                    return (
                      <div class="group relative flex flex-col bg-white">
                        {/* Discount Badge */}
                        <div class="absolute top-4 left-4 z-20 pointer-events-none">
                          {hasDiscount && <div class="bg-red-600 text-white text-[8px] font-bold px-2.5 py-1 uppercase tracking-[0.2em] shadow-sm">{p.discount_percent}% OFF</div>}
                        </div>

                        {/* Wishlist Button - Hover Only */}
                        <button type="button" onclick={"window.toggleWishlist(event, '" + p.id + "')"} class="absolute top-4 right-4 z-20 p-2 bg-white/80 backdrop-blur-sm rounded-full transition-all duration-300 hover:bg-white hover:text-red-500 hover:scale-110 shadow-sm opacity-0 group-hover:opacity-100">
                          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path id={'wishlist-icon-' + p.id} stroke-linecap="round" stroke-linejoin="round" stroke-width="1.2" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" fill={p.is_wishlisted ? "red" : "none"} stroke={p.is_wishlisted ? "red" : "currentColor"} />
                          </svg>
                        </button>

                        <a href={"/shop/" + p.slug} class="flex flex-col h-full relative z-10">
                          <div class="aspect-[4/5] overflow-hidden bg-[#f9f9f9] mb-6 relative border border-neutral-100">
                              <img src={displayImg} class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-1000" alt={p.name} />
                              {isSoldOut && (
                                <div class="absolute inset-0 bg-white/60 backdrop-blur-[2px] flex items-center justify-center">
                                   <span class="text-black text-[10px] font-bold uppercase tracking-[0.4em] border border-black px-4 py-2 bg-white">Sold Out</span>
                                </div>
                              )}
                          </div>
                          <div class="space-y-2 text-center px-2 flex-1 flex flex-col justify-between">
                            <div>
                              <h4 class="text-[10px] uppercase font-bold tracking-[0.15em] line-clamp-2 min-h-[30px] leading-relaxed">{p.name}</h4>
                              <p class="text-[9px] uppercase tracking-[0.2em] text-neutral-400 mt-1">{p.brand || siteTitle}</p>
                            </div>
                            <div class="pt-2 flex items-center justify-center gap-3">
                              {hasDiscount ? (
                                <><span class="text-[10px] text-neutral-300 line-through">{formatIDR(p.price)}</span><span class="text-[11px] font-bold text-red-600">{formatIDR(finalPrice)}</span></>
                              ) : <span class="text-[11px] font-bold">{formatIDR(p.price)}</span>}
                            </div>
                          </div>
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </main>

        <footer class="w-full bg-black py-24 px-6 mt-20 text-white">
          <div class="max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-20">
            {footerData.columns?.map((col: any) => (
              <div class="space-y-8">
                <h5 class="text-[11px] font-bold uppercase tracking-[0.4em]">{col.title}</h5>
                <ul class="space-y-5">
                  {col.links?.map((lnk: any) => (
                    <li><a href={lnk.url} class="text-[11px] uppercase tracking-widest hover:pl-2 transition-all block">{lnk.name}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div class="max-w-[1200px] mx-auto mt-24 pt-12 border-t border-white/10 flex justify-between text-[11px] font-bold uppercase tracking-widest opacity-60">
             <span>&copy; {new Date().getFullYear()} {siteTitle}</span>
             <div class="flex gap-8"><a href="/terms">Terms</a><a href="/privacy">Privacy</a></div>
          </div>
        </footer>

        <script dangerouslySetInnerHTML={{ __html: `
          window.toggleWishlist = async (e, productId) => {
            e.preventDefault(); e.stopPropagation();
            try {
              const res = await fetch('/api/wishlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ product_id: productId })
              });
              const data = await res.json().catch(() => ({}));
              if (res.status === 401) { alert('Please sign in to save pieces.'); return; }
              if (res.ok && data.success !== false) {
                const icon = document.getElementById('wishlist-icon-' + productId);
                if (icon) {
                  if (data.is_wishlisted) { icon.setAttribute('fill', 'red'); icon.setAttribute('stroke', 'red'); }
                  else { icon.setAttribute('fill', 'none'); icon.setAttribute('stroke', 'currentColor'); }
                }
              }
            } catch(err) { console.error('Wishlist Error:', err); }
          };

          window.addEventListener('scroll', function() {
            const header = document.getElementById('main-header');
            if (header) {
              if (window.scrollY > 80) header.classList.add('is-scrolled');
              else header.classList.remove('is-scrolled');
            }
          });
          
          document.addEventListener('DOMContentLoaded', () => {
            // Cart UI initialization logic here
          });
        `}} />
      </body>
    </html>
  );
});