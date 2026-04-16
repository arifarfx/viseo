import { createRoute } from 'honox/factory';
import { getProductBySlug } from '../../utils/catalog';
import { getAuthUser } from '../../utils/auth';

export default createRoute(async (c) => {
  const db = c.env.DB;
  const slug = c.req.param('slug');
  const authUser = await getAuthUser(c);

  // 1. LOGIKA UTAMA: Cek apakah slug ini Produk atau Kategori
  let product: any = await getProductBySlug(c, slug);

  if (product && authUser) {
    const wishCheck = await db.prepare("SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?").bind(authUser.id, product.id).first();
    product.is_wishlisted = !!wishCheck;
  }
  
  let parentCategory: any = null;
  let productsByCategory: any[] = [];
  let relatedProducts: any[] = [];

  let brands: any[] = [];
  let colors: any[] = [];

  const url = new URL(c.req.url);
  const selectedBrands = url.searchParams.getAll('brand');
  const selectedColors = url.searchParams.getAll('color');
  const minPrice = url.searchParams.get('min_price') || '';
  const maxPrice = url.searchParams.get('max_price') || '';
  const sort = url.searchParams.get('sort') || 'newest';
  const hideSoldout = url.searchParams.get('hide_soldout') === 'true';

  if (product) {
    let relQuery = `SELECT p.*`;
    if (authUser) {
        relQuery += `, CASE WHEN w.id IS NOT NULL THEN 1 ELSE 0 END as is_wishlisted 
                     FROM products p 
                     LEFT JOIN wishlists w ON w.product_id = p.id AND w.user_id = ? `;
    } else {
        relQuery += ` FROM products p `;
    }
    // Limit dinaikkan agar bisa menampilkan 5 atau lebih card di swiper
    relQuery += ` WHERE p.category_id = ? AND p.id != ? AND p.is_active = 1 LIMIT 10`;
    
    const params = authUser ? [authUser.id, product.category_id, product.id] : [product.category_id, product.id];
    const { results } = await db.prepare(relQuery).bind(...params).all();
    relatedProducts = results;
  } else {
    parentCategory = await db.prepare("SELECT * FROM categories WHERE slug = ? AND (parent_id IS NULL OR parent_id = '')").bind(slug).first();
    if (parentCategory) {
      // Fetch Brands yang relevan dengan kategori ini
      const brandsRaw: any = await db.prepare(`
        SELECT DISTINCT p.brand FROM products p
        JOIN categories c ON p.category_id = c.id
        WHERE (c.id = ? OR c.parent_id = ?) AND p.brand IS NOT NULL AND p.brand != '' ORDER BY p.brand ASC
      `).bind(parentCategory.id, parentCategory.id).all();
      brands = brandsRaw.results || [];

      // Fetch Colors yang relevan dengan kategori ini
      const colorsRaw: any = await db.prepare(`
        SELECT DISTINCT p.color FROM products p
        JOIN categories c ON p.category_id = c.id
        WHERE (c.id = ? OR c.parent_id = ?) AND p.color IS NOT NULL AND p.color != '' ORDER BY p.color ASC
      `).bind(parentCategory.id, parentCategory.id).all();
      colors = colorsRaw.results || [];

      let query = `
        SELECT p.*, c.name as category_name
      `;
      if (authUser) {
          query += `, CASE WHEN w.id IS NOT NULL THEN 1 ELSE 0 END as is_wishlisted 
                    FROM products p
                    JOIN categories c ON p.category_id = c.id
                    LEFT JOIN wishlists w ON w.product_id = p.id AND w.user_id = ? `;
      } else {
          query += ` FROM products p
                    JOIN categories c ON p.category_id = c.id `;
      }
      query += ` WHERE (c.id = ? OR c.parent_id = ?) AND p.is_active = 1 `;
      
      const params: any[] = authUser ? [authUser.id, parentCategory.id, parentCategory.id] : [parentCategory.id, parentCategory.id];

      // Brand Filter
      if (selectedBrands.length > 0) {
        const placeholders = selectedBrands.map(() => '?').join(',');
        query += ` AND p.brand IN (${placeholders})`;
        params.push(...selectedBrands);
      }

      // Color Filter
      if (selectedColors.length > 0) {
        const placeholders = selectedColors.map(() => '?').join(',');
        query += ` AND p.color IN (${placeholders})`;
        params.push(...selectedColors);
      }

      if (minPrice) { query += " AND p.price >= ?"; params.push(Number(minPrice)); }
      if (maxPrice) { query += " AND p.price <= ?"; params.push(Number(maxPrice)); }
      if (hideSoldout) { query += " AND p.stock > 0"; }

      if (sort === 'price_asc') query += " ORDER BY p.price ASC";
      else if (sort === 'price_desc') query += " ORDER BY p.price DESC";
      else query += " ORDER BY p.created_at DESC";

      const { results } = await db.prepare(query).bind(...params).all();
      productsByCategory = results;
    }
  }

  let siteTitle = 'viseo Luxury';
  let headerData: any = {};
  let footerData: any = {};
  try {
    const storeSettingsRow: any = await db.prepare("SELECT config_json FROM store_settings WHERE id = 'GLOBAL'").first();
    if (storeSettingsRow?.config_json) siteTitle = JSON.parse(storeSettingsRow.config_json).store_name || siteTitle;
    
    const headerRow: any = await db.prepare("SELECT content_json FROM frontpage_widgets WHERE widget_type = 'header_widget' AND is_active = 1 ORDER BY id DESC LIMIT 1").first();
    const footerRow: any = await db.prepare("SELECT content_json FROM frontpage_widgets WHERE widget_type = 'footer_widget' AND is_active = 1 ORDER BY id DESC LIMIT 1").first();
    headerData = headerRow ? JSON.parse(headerRow.content_json || '{}') : {};
    footerData = footerRow ? JSON.parse(footerRow.content_json || '{}') : {};
  } catch(e) {}

  if (!product && !parentCategory) return c.notFound();
  const formatIDR = (p: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(p || 0);
  const images = product ? JSON.parse(product.images_json || '[]') : [];

  return c.html(
    <html lang="en">
      <head>
        <meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{product ? product.name : parentCategory.name} | {siteTitle}</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css" />
        <style dangerouslySetInnerHTML={{ __html: `
          @import url('https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400..900;1,400..900&family=Inter:wght@100..900&display=swap');
          body { font-family: 'Inter', sans-serif; background: white; color: #1a1a1a; margin: 0; overflow-x: hidden; }
          .font-serif { font-family: 'Bodoni Moda', serif; }
          .nav-link { position: relative; padding-bottom: 4px; }
          .nav-link::after { content: ''; position: absolute; width: 0; height: 1.5px; bottom: 0; left: 0; background-color: black; transition: width 0.3s ease; }
          .nav-link:hover::after { width: 100%; }
          .drawer-transform { transform: translateX(100%); transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1); }
          .drawer-open { transform: translateX(0) !important; }
          .overlay-fade { opacity: 0; visibility: hidden; transition: all 0.5s ease; }
          .overlay-visible { opacity: 1 !important; visibility: visible !important; }
          /* Custom style untuk Swiper Buttons agar permanen muncul di hover area gambar utama tanpa kotak */
          .product-main-swiper .swiper-button-next, .product-main-swiper .swiper-button-prev { color: black !important; background: transparent !important; box-shadow: none !important; width: auto; height: auto; opacity: 0; transition: opacity 0.3s; }
          .product-main-swiper:hover .swiper-button-next, .product-main-swiper:hover .swiper-button-prev { opacity: 1; }
          .product-main-swiper .swiper-button-next::after, .product-main-swiper .swiper-button-prev::after { font-size: 28px !important; font-weight: bold; }
        `}} />
      </head>
      <body>
        {headerData.favicon && <link rel="icon" href={headerData.favicon} />}
        <header id="main-header" class="w-full bg-white z-[100] sticky top-0 border-b border-neutral-100 shadow-sm transition-all duration-300">
  {/* STYLE INTERNAL: Logika Layout Shift saat Scroll */}
  <style dangerouslySetInnerHTML={{ __html: `
    .nav-link { position: relative; padding-bottom: 4px; }
    .nav-link::after { content: ''; position: absolute; width: 0; height: 1.5px; bottom: 0; left: 0; background-color: #D4AF37; transition: width 0.3s ease; }
    .nav-link:hover::after { width: 100%; }
    .mega-menu-transition { transition: all 0.3s ease-in-out; }
    
    /* OVERLAY & DRAWER */
    .overlay-fade { opacity: 0; visibility: hidden; transition: all 0.5s ease; display: none; }
    .overlay-visible { opacity: 1 !important; visibility: visible !important; display: block !important; }
    .drawer-transform { transform: translateX(100%); transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1); }
    .drawer-transform-left { transform: translateX(-100%); transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1); }
    .drawer-open { transform: translateX(0) !important; }

    /* --- LOGIKA STICKY COMPACT (2 BARIS) --- */
    /* Sembunyikan baris paling atas (original top bar) */
    #main-header.is-scrolled .original-top-bar { display: none !important; }

    /* Atur Main Bar (Baris Tengah) saat scroll */
    #main-header.is-scrolled .main-bar-content { 
        padding-top: 10px !important; 
        padding-bottom: 10px !important; 
        grid-template-columns: auto 1fr !important; /* Hanya Logo dan Pengumuman */
    }

    /* Hilangkan Search & Icons */
    #main-header.is-scrolled .search-container, 
    #main-header.is-scrolled .icons-container { 
        display: none !important; 
    }

    /* Tampilkan pengumuman di baris logo hanya saat scroll */
    .scrolled-announcement { display: none; }
    #main-header.is-scrolled .scrolled-announcement { 
        display: flex !important; 
        justify-content: flex-end;
        align-items: center;
    }

    /* Logo geser kiri */
    #main-header.is-scrolled .logo-container { justify-content: flex-start !important; }
    #main-header.is-scrolled .logo-img { width: 130px !important; }
  `}} />

  {/* 1. ORIGINAL TOP BAR (Dihilangkan saat scroll) */}
  <div class="original-top-bar w-full border-b border-neutral-50 py-2 hidden md:block">
    <div class="max-w-[1200px] mx-auto px-6 flex justify-end">
      <span class="text-[9px] tracking-[0.3em] text-neutral-400 uppercase">
        {headerData.top_bar_text || "Need Help? WA: +65 81234567890"}
      </span>
    </div>
  </div>

  {/* 2. MAIN BAR (Tetap ada, tapi layout berubah saat scroll) */}
  <div class="main-bar-content max-w-[1200px] mx-auto px-6 py-6 hidden md:grid grid-cols-3 items-center transition-all duration-300">
    {/* Kiri: Search (Hilang saat scroll) */}
    <div class="search-container">
        <form action="/shop" method="get" class="flex items-center gap-2 group w-fit">
          <button type="submit" class="p-1 cursor-pointer">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
              <path d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
          </button>
          <input type="text" name="search" placeholder="SEARCH..." class="text-[10px] font-bold uppercase tracking-[0.2em] outline-none border-b border-transparent focus:border-black bg-transparent w-24 focus:w-40 transition-all placeholder-neutral-400 group-hover:placeholder-black" />
        </form>
    </div>

    {/* Tengah: Logo (Geser ke kiri saat scroll) */}
    <div class="logo-container flex justify-center transition-all duration-300">
      <a href="/">
        <img
          src={headerData.logo_desktop || headerData.logo || '/logo.png'}
          style={{ width: headerData.logo_width_desktop || '200px' }}
          class="logo-img object-contain transition-all duration-300"
          alt={siteTitle}
        />
      </a>
    </div>

    {/* Kanan: Icons ATAU Pengumuman (Tergantung Scroll) */}
    <div class="icons-container flex justify-end items-center gap-8">
      <a href="/login" class="flex items-center gap-2 group">
        <svg class="w-5 h-5 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>
        <span class="text-[10px] font-bold uppercase tracking-[0.2em]">Sign In</span>
      </a>
      <button id="cart-trigger-desktop" class="flex items-center gap-2 relative group">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.2"><path d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" /></svg>
        <span class="cart-badge absolute -top-1 -right-2 bg-black text-white text-[7px] w-4 h-4 flex items-center justify-center rounded-full font-bold">0</span>
      </button>
    </div>

    {/* BARIS BARU: Pengumuman yang "turun" ke sini saat scroll */}
    <div class="scrolled-announcement">
        <span class="text-[9px] tracking-[0.3em] text-neutral-400 uppercase">
          {headerData.top_bar_text || "Need Help? WA: +65 81234567890"}
        </span>
    </div>
  </div>

  {/* 3. MENU BAR (Baris Ketiga -> Baris Kedua saat scroll) */}
  <div class="w-full border-y-[2px] border-neutral-200 hidden md:block">
    <div class="max-w-[1200px] mx-auto px-6 flex justify-start items-center h-[36px] gap-12 relative">
      {headerData.menu?.map((cat: any) => (
        <div class="group h-full flex items-center">
          <a href={cat.url} class="text-[10px] font-bold tracking-[0.2em] nav-link transition-colors hover:text-[#D4AF37] flex items-center gap-1 h-full">
            <span dangerouslySetInnerHTML={{ __html: cat.title }} />
          </a>
          {cat.columns?.length > 0 && (
            <div class="absolute left-0 top-full w-full bg-white border-b border-neutral-100 shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible mega-menu-transition translate-y-2 group-hover:translate-y-0 z-[200]">
              <div class="max-w-[1200px] mx-auto grid grid-cols-4 gap-12 p-12 text-left">
                {cat.columns.map((col: any) => (
                  <div class="space-y-6">
                    {col.heading_url ? (
                      <a href={col.heading_url} class="block border-b border-neutral-50 pb-2 hover:text-[#D4AF37] transition-colors group/heading">
                        <h4 class="text-[9px] font-bold uppercase tracking-[0.4em] text-neutral-400 group-hover/heading:text-[#D4AF37] transition-colors" dangerouslySetInnerHTML={{ __html: col.heading }} />
                      </a>
                    ) : (
                      <h4 class="text-[9px] font-bold uppercase tracking-[0.4em] text-neutral-400 border-b border-neutral-50 pb-2" dangerouslySetInnerHTML={{ __html: col.heading }} />
                    )}
                    <ul class="space-y-4">
                      {col.links.map((lnk: any) => (
                        <li>
                          <a href={lnk.url} class="text-[11px] tracking-widest hover:pl-2 transition-all block text-neutral-600 hover:text-[#D4AF37]">
                            <span dangerouslySetInnerHTML={{ __html: lnk.name }} />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  </div>

  {/* 4. MOBILE HEADER */}
  <div class="md:hidden bg-white px-4 py-4 flex justify-between items-center relative border-b border-neutral-50">
    <button id="mobile-menu-open" class="p-1">
      <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>
    </button>
    <div class="absolute left-1/2 -translate-x-1/2">
      <a href="/"><img src={headerData.logo_mobile || headerData.logo || '/logo.png'} style={{ width: headerData.logo_width_mobile || '45px' }} class="object-contain" alt={siteTitle} /></a>
    </div>
    <button id="cart-trigger-mobile" class="relative">
      <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.2"><path d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" /></svg>
      <span class="cart-badge absolute top-0 -right-2 bg-black text-white text-[7px] w-4 h-4 flex items-center justify-center rounded-full font-bold">0</span>
    </button>
  </div>

  {/* SCRIPT SCROLL DETECTOR */}
  <script dangerouslySetInnerHTML={{ __html: `
    window.addEventListener('scroll', function() {
      const header = document.getElementById('main-header');
      if (window.scrollY > 80) {
        header.classList.add('is-scrolled');
      } else {
        header.classList.remove('is-scrolled');
      }
    });
  `}} />

  {/* OVERLAYS */}
  <div id="cart-overlay" class="fixed inset-0 bg-black/40 z-[300] overlay-fade">
    <div id="cart-drawer" class="absolute right-0 top-0 h-full w-full md:w-[450px] bg-white shadow-2xl drawer-transform flex flex-col translate-x-[100%] transition-transform duration-500">
      <div class="p-6 border-b flex justify-between items-center">
        <span class="text-[10px] font-bold uppercase tracking-[0.3em]">Shopping Bag (<span class="cart-badge">0</span>)</span>
        <button id="cart-close" class="p-2 uppercase text-[9px] font-bold tracking-widest opacity-40 hover:opacity-100 transition-opacity">Close</button>
      </div>
      <div id="cart-empty-state" class="flex-1 overflow-y-auto p-12 flex flex-col items-center justify-center text-center">
        <svg class="w-16 h-16 opacity-5 mb-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" stroke-width="1" /></svg>
        <p class="text-[11px] uppercase tracking-[0.2em] opacity-30">Your bag is currently empty.</p>
        <button id="cart-close-empty" class="mt-8 border border-black px-10 py-4 text-[9px] font-bold uppercase tracking-widest hover:bg-black hover:text-white transition-all">Start Shopping</button>
      </div>
      <div id="cart-items-list" class="flex-1 overflow-y-auto p-6 hidden"></div>
      <div class="p-8 border-t bg-neutral-50 space-y-6">
        <div class="flex justify-between text-[11px] font-bold uppercase tracking-widest"><span>Subtotal</span><span id="cart-subtotal">Rp 0</span></div>
        <button id="cart-checkout-btn" class="w-full bg-black text-white py-5 text-[10px] font-bold uppercase tracking-[0.3em] opacity-30 cursor-not-allowed transition-all">Proceed to Checkout</button>
      </div>
    </div>
  </div>

  <div id="mobile-menu-overlay" class="fixed inset-0 bg-black/40 z-[250] overlay-fade">
    <div id="mobile-menu-drawer" class="absolute left-0 top-0 h-full w-[85%] bg-white shadow-2xl drawer-transform-left translate-x-[-100%] transition-transform duration-500 flex flex-col">
      <div class="p-6 border-b flex justify-between items-center">
        <span class="text-[10px] font-bold uppercase tracking-widest">Navigation</span>
        <button id="mobile-menu-close" class="p-2 uppercase text-[9px] font-bold tracking-widest opacity-40">Close</button>
      </div>
      <div class="flex-1 overflow-y-auto px-8 py-12 space-y-10">
        <form action="/shop" method="get" class="flex items-center gap-2 border-b border-neutral-100 pb-2">
          <input type="text" name="search" placeholder="SEARCH..." class="w-full text-[10px] font-bold uppercase tracking-[0.2em] outline-none bg-transparent" />
          <button type="submit"><svg class="w-4 h-4 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg></button>
        </form>
        {headerData.menu?.map((cat: any) => (
          <div class="space-y-4">
            <a href={cat.url} class="text-[12px] font-bold uppercase tracking-widest block border-b border-neutral-50 pb-2 hover:text-[#D4AF37] transition-colors">
              <span dangerouslySetInnerHTML={{ __html: cat.title }} />
            </a>
          </div>
        ))}
      </div>
    </div>
  </div>
</header>

        <main class="mb-0 pb-0">
          {product ? (
            /* ==========================================
               TAMPILAN DETAIL PRODUK (LENGKAP)
               ========================================== */
            <div class="max-w-[1200px] mx-auto px-4 md:px-6 relative pb-0 pt-6 mb-0">
              {/* BREADCRUMBS */}
              <nav class="flex items-center gap-2 text-[9px] uppercase tracking-[0.2em] text-neutral-400 py-6 mb-4 border-b border-neutral-100">
                <a href="/" class="hover:text-black transition-colors">Home</a><span>/</span>
                <a href="/shop" class="hover:text-black transition-colors">Shop</a><span>/</span>
                <span class="text-black font-bold truncate max-w-[200px] uppercase">{product.name}</span>
              </nav>

              <div class="flex flex-col lg:flex-row gap-12 lg:gap-20 items-start">
                {/* KIRI: GALERI PRODUK - md:sticky dihidupkan, mobile scroll biasa */}
                <div class="lg:w-7/12 flex flex-col md:flex-row gap-4 w-full self-start lg:sticky lg:top-32">
                  
                  {/* SLIDER KECIL (Thumbnails) */}
                  <div class="order-2 md:order-1 flex md:flex-col items-center w-full md:w-20 gap-2">
                    <button id="t-prev" class="hidden md:block text-neutral-300 hover:text-black transition"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M5 15l7-7 7 7" stroke-width="2"/></svg></button>
                    <div class="swiper product-thumb-swiper h-20 md:h-[440px] w-full">
                      <div class="swiper-wrapper">
                        {images.map((img: string, i: number) => (
                          <div key={i} class="swiper-slide !h-20 !w-20 cursor-pointer border border-neutral-100 hover:border-black transition-all bg-white overflow-hidden">
                            <img src={img} class="w-full h-full object-cover aspect-square" alt="thumb" />
                          </div>
                        ))}
                      </div>
                    </div>
                    <button id="t-next" class="hidden md:block text-neutral-300 hover:text-black transition"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M19 9l-7 7-7-7" stroke-width="2"/></svg></button>
                  </div>

                  {/* SLIDER BESAR - md:mt-[24px] ditambahkan agar sejajar turun dengan thumbnail atas */}
                  <div class="order-1 md:order-2 flex-1 bg-white relative group cursor-zoom-in border border-neutral-50 overflow-hidden md:h-[440px] md:mt-[24px]">
                    <div class="swiper product-main-swiper h-full w-full">
                      <div class="swiper-wrapper">
                        {images.map((img: string, idx: number) => (
                          <div key={idx} class="swiper-slide flex items-center justify-center h-full w-full bg-white" onclick={`window.openZoom(${idx})`}>
                            <img src={img} class="w-full h-full object-contain" alt="main" />
                          </div>
                        ))}
                      </div>
                      {/* PANAH NAVIGASI KIRI & KANAN (CSS sudah dibersihkan) */}
                      <div class="swiper-button-next opacity-0 group-hover:opacity-100 transition-opacity"></div>
                      <div class="swiper-button-prev opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    </div>
                  </div>
                </div>

                {/* KANAN: INFO HARGA, BUTTON, & TABEL DETAIL */}
                <div class="lg:w-5/12 w-full space-y-10">
                  <div class="border-b border-neutral-100 pb-8">
                    <a href={`/shop?brand=${encodeURIComponent(product.brand)}`} class="text-[10px] font-bold tracking-[0.4em] text-neutral-400 uppercase mb-3 hover:text-black transition inline-block">{product.brand}</a>
                    <h1 class="text-3xl font-serif italic tracking-tight text-neutral-900 leading-tight mb-6 uppercase">{product.name}</h1>
                    
                    {/* ========== FIX: DISKON PADA SINGLE PRODUK ========== */}
                    <div class="flex items-center gap-6">
                      {product.discount_percent && product.discount_percent > 0 ? (
                        <>
                          <div class="flex flex-col">
                            <span class="text-sm text-neutral-400 line-through tracking-widest">{formatIDR(product.price)}</span>
                            <span class="text-2xl font-bold text-red-600 tracking-widest">{formatIDR(product.price - (product.price * (product.discount_percent / 100)))}</span>
                          </div>
                          <div class="bg-red-600 text-white text-[10px] font-bold px-3 py-1.5 uppercase tracking-[0.2em] shadow-sm">
                            {product.discount_percent}% OFF
                          </div>
                        </>
                      ) : (
                        <span class="text-2xl font-bold tracking-widest">{formatIDR(product.price)}</span>
                      )}
                      <span class="text-[9px] px-3 py-1 bg-neutral-100 text-neutral-500 font-bold uppercase tracking-widest border border-neutral-200">{product.condition}</span>
                    </div>
                    {/* ==================================================== */}
                    
                  </div>

                  {/* TOMBOL ADD TO BAG DAN WISHLIST */}
                  <div class="flex gap-4">
                    <button id="add-to-bag-btn" class="flex-1 bg-black text-white py-5 text-[10px] font-bold tracking-[0.4em] uppercase hover:bg-neutral-800 transition-all active:scale-95 flex justify-center items-center gap-3">
                      <span>Add to Bag</span>
                    </button>
                    <button onclick={`window.toggleWishlist(event, '${product.id}')`} class="w-14 md:w-16 flex items-center justify-center border border-neutral-200 hover:border-black transition-all group">
                      <svg class="w-5 h-5 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path 
                          id={`wishlist-icon-${product.id}`} 
                          stroke-linecap="round" 
                          stroke-linejoin="round" 
                          stroke-width="1.5" 
                          d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" 
                          fill={product.is_wishlisted ? "red" : "none"}
                          stroke={product.is_wishlisted ? "red" : "currentColor"}
                        />
                      </svg>
                    </button>
                  </div>

                  <div class="space-y-6 pt-4">
                    <h3 class="text-[10px] font-bold uppercase tracking-[0.3em] text-neutral-400 border-b border-neutral-100 pb-2">Product Details</h3>
                    <table class="w-full text-[12px] border-separate border-spacing-y-3">
                      <tbody>
                        {[
                          { l: 'Color', v: product.color }, { l: 'Material', v: product.exterior_material },
                          { l: 'Hardware', v: product.hardware_color }, { l: 'Dimensions', v: product.dimensions },
                          { l: 'Year', v: product.production_year }, { l: 'Includes', v: product.inclusions }
                        ].map(row => row.v && (
                          <tr key={row.l}>
                            <td class="text-neutral-400 uppercase tracking-widest text-[9px] font-bold w-1/3 py-1">{row.l}</td>
                            <td class="text-neutral-900 font-medium py-1">{row.v}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div class="pt-6 border-t border-neutral-100">
                    <h3 class="text-[10px] font-bold uppercase tracking-[0.3em] text-neutral-400 mb-6">Description</h3>
                    <div class="prose prose-sm max-w-none text-neutral-500 leading-relaxed font-light text-[13px]" dangerouslySetInnerHTML={{ __html: product.description }} />
                  </div>
                </div>
              </div>

              {/* RELATED PRODUCTS */}
              {relatedProducts.length > 0 && (
                <div class="mt-16 pt-10 border-t border-neutral-100 pb-12">
                  <h2 class="text-2xl font-serif italic text-center mb-16 uppercase tracking-widest">You May Also Like</h2>
                  
                  {/* ========== FIX: SWIPER RELATED PRODUCT + PANAH LEBIH NAIK & JELAS ========== */}
                  <div class="relative group/related px-0 md:px-12 pb-0 mb-0">
                    <div class="swiper related-products-swiper mb-0">
                      <div class="swiper-wrapper pb-0 mb-0">
                        {relatedProducts.map((p: any) => {
                          const rImgs = JSON.parse(p.images_json || '[]');
                          const displayImg = rImgs.length > 0 ? rImgs[0] : '/placeholder.png';
                          
                          const hasDiscount = Boolean(p.discount_percent && p.discount_percent > 0);
                          const finalPrice = hasDiscount ? p.price - (p.price * (p.discount_percent / 100)) : p.price;

                          return (
                            <div class="swiper-slide group relative flex flex-col bg-white" key={p.id}>
                              <div class="absolute top-4 left-4 z-20 pointer-events-none">
                                {hasDiscount ? (
                                  <div class="bg-red-600 text-white text-[8px] font-bold px-2.5 py-1 uppercase tracking-[0.2em] shadow-sm">
                                    {p.discount_percent}% OFF
                                  </div>
                                ) : null}
                              </div>
                              <button 
                                type="button"
                                onclick={`window.toggleWishlist(event, '${p.id}')`} 
                                class="absolute top-2 right-2 z-10 p-1.5 bg-white/90 backdrop-blur-sm rounded-full transition-all duration-300 hover:text-red-500 hover:scale-110 shadow-sm opacity-60 hover:opacity-100" 
                                aria-label="Add to Wishlist"
                              >
                                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path 
                                    id={`wishlist-icon-${p.id}`} 
                                    stroke-linecap="round" 
                                    stroke-linejoin="round" 
                                    stroke-width="1.5" 
                                    d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" 
                                    fill={p.is_wishlisted ? "red" : "none"}
                                    stroke={p.is_wishlisted ? "red" : "currentColor"}
                                  />
                                </svg>
                              </button>
                              <a href={`/shop/${p.slug}`} class="block">
                                <div class="aspect-[3/4] overflow-hidden bg-neutral-50 border border-neutral-50 relative">
                                  <img src={displayImg} class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" alt={p.name} />
                                </div>
                                <div class="text-center mt-4">
                                  <p class="text-[9px] font-bold text-neutral-400 uppercase tracking-widest">{p.brand}</p>
                                  <h3 class="text-[10px] font-bold uppercase tracking-widest mt-1 line-clamp-1">{p.name}</h3>
                                  <div class="pt-2 flex items-center justify-center gap-3">
                                    {hasDiscount ? (
                                      <>
                                        <span class="text-[10px] text-neutral-300 line-through decoration-neutral-300">{formatIDR(p.price)}</span>
                                        <span class="text-[11px] font-bold text-red-600 tracking-tight">{formatIDR(finalPrice)}</span>
                                      </>
                                    ) : (
                                      <span class="text-[11px] font-bold tracking-tight">{formatIDR(p.price)}</span>
                                    )}
                                  </div>
                                </div>
                              </a>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    {/* PANAH RELATED PRODUCTS - KETINGGIAN 10% SESUAI REQUEST ANDA */}
                    <button class="swiper-button-prev-related absolute top-[10%] -translate-y-1/2 left-2 md:-left-4 z-20 w-10 h-10 md:w-12 md:h-12 bg-white rounded-full text-black hover:bg-black hover:text-white flex items-center justify-center transition-all duration-300 shadow-[0_4px_12px_rgba(0,0,0,0.15)] opacity-100 md:opacity-0 group-hover/related:opacity-100 disabled:opacity-0 cursor-pointer">
                      <svg class="w-5 h-5 md:w-6 md:h-6 currentColor" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" /></svg>
                    </button>
                    <button class="swiper-button-next-related absolute top-[10%] -translate-y-1/2 right-2 md:-right-4 z-20 w-10 h-10 md:w-12 md:h-12 bg-white rounded-full text-black hover:bg-black hover:text-white flex items-center justify-center transition-all duration-300 shadow-[0_4px_12px_rgba(0,0,0,0.15)] opacity-100 md:opacity-0 group-hover/related:opacity-100 disabled:opacity-0 cursor-pointer">
                      <svg class="w-5 h-5 md:w-6 md:h-6 currentColor" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" /></svg>
                    </button>
                  </div>
                  {/* ===================================================================== */}
                  
                </div>
              )}
            </div>
          ) : (
            /* ==========================================
               TAMPILAN GRID KATEGORI (HYBRID ROUTE)
               ========================================== */
            <div class="max-w-[1200px] mx-auto py-20 px-6">
              <div class="text-center mb-20 space-y-4">
                <h1 class="text-5xl font-serif italic uppercase tracking-[0.2em]">{parentCategory.name}</h1>
                <div class="w-20 h-px bg-black mx-auto"></div>
                <p class="text-[10px] uppercase tracking-[0.4em] text-neutral-400">Showing {productsByCategory.length} items</p>
              </div>

              <div class="flex flex-col lg:flex-row gap-12">
                {/* SIDEBAR FILTER ACCORDION UNTUK PARENT CATEGORY */}
                <aside class="w-full lg:w-64 flex-shrink-0">
                  <form method="get" action={`/shop/${parentCategory.slug}`} class="space-y-6 sticky top-32">
                    <div class="flex justify-between items-center border-b border-black pb-3">
                       <span class="text-[10px] font-bold uppercase tracking-[0.3em]">Filters</span>
                       <a href={`/shop/${parentCategory.slug}`} class="text-[9px] uppercase tracking-widest text-neutral-400 hover:text-black transition-colors">Clear All</a>
                    </div>

                    {/* FILTER COLOR */}
                    {colors.length > 0 ? (
                      <details class="group/details [&_summary::-webkit-details-marker]:hidden border-b border-neutral-100 pb-3">
                        <summary class="flex items-center justify-between cursor-pointer list-none">
                          <h4 class="text-[10px] font-bold uppercase tracking-widest text-neutral-800">Color</h4>
                          <span class="transition group-open/details:rotate-180 text-neutral-400">
                            <svg fill="none" height="12" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" width="12"><path d="M6 9l6 6 6-6"></path></svg>
                          </span>
                        </summary>
                        <div class="space-y-3 pt-4 pb-2 max-h-48 overflow-y-auto no-scrollbar">
                          {colors.map((c: any) => (
                            <label class="flex items-center gap-3 cursor-pointer group">
                              <input type="checkbox" name="color" value={c.color} checked={selectedColors.includes(c.color)} class="appearance-none w-3.5 h-3.5 border border-neutral-400 checked:border-black checked:bg-black transition-colors relative after:content-[''] after:absolute after:hidden checked:after:block after:left-[4px] after:top-[1px] after:w-[4px] after:h-[8px] after:border-solid after:border-white after:border-r-[1.5px] after:border-b-[1.5px] after:rotate-45" />
                              <span class="text-[10px] uppercase tracking-widest text-neutral-500 group-hover:text-black transition-colors">{c.color}</span>
                            </label>
                          ))}
                        </div>
                      </details>
                    ) : null}

                    {/* FILTER DESIGNERS / BRAND */}
                    {brands.length > 0 ? (
                      <details class="group/details [&_summary::-webkit-details-marker]:hidden border-b border-neutral-100 pb-3">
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
                    ) : null}

                    {/* FILTER PRICE RANGE */}
                    <details class="group/details [&_summary::-webkit-details-marker]:hidden border-b border-neutral-100 pb-3">
                      <summary class="flex items-center justify-between cursor-pointer list-none">
                        <h4 class="text-[10px] font-bold uppercase tracking-widest text-neutral-800">Price Range</h4>
                        <span class="transition group-open/details:rotate-180 text-neutral-400">
                          <svg fill="none" height="12" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" width="12"><path d="M6 9l6 6 6-6"></path></svg>
                        </span>
                      </summary>
                      <div class="grid grid-cols-2 gap-4 pt-4 pb-2">
                        <div>
                          <input type="number" name="min_price" value={minPrice} placeholder="Min (IDR)" class="w-full border-b border-neutral-200 py-2 outline-none text-[10px] focus:border-black bg-transparent transition-colors placeholder:text-neutral-300" />
                        </div>
                        <div>
                          <input type="number" name="max_price" value={maxPrice} placeholder="Max (IDR)" class="w-full border-b border-neutral-200 py-2 outline-none text-[10px] focus:border-black bg-transparent transition-colors placeholder:text-neutral-300" />
                        </div>
                      </div>
                    </details>

                    {/* FILTER AVAILABILITY (SOLD OUT) */}
                    <details class="group/details [&_summary::-webkit-details-marker]:hidden border-b border-neutral-100 pb-3">
                      <summary class="flex items-center justify-between cursor-pointer list-none">
                        <h4 class="text-[10px] font-bold uppercase tracking-widest text-neutral-800">Availability</h4>
                        <span class="transition group-open/details:rotate-180 text-neutral-400">
                          <svg fill="none" height="12" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" width="12"><path d="M6 9l6 6 6-6"></path></svg>
                        </span>
                      </summary>
                      <div class="pt-4 pb-2">
                        <label class="flex items-center gap-3 cursor-pointer group">
                           <input type="checkbox" name="hide_soldout" value="true" checked={hideSoldout} class="appearance-none w-3.5 h-3.5 border border-neutral-400 checked:border-black checked:bg-black transition-colors relative after:content-[''] after:absolute after:hidden checked:after:block after:left-[4px] after:top-[1px] after:w-[4px] after:h-[8px] after:border-solid after:border-white after:border-r-[1.5px] after:border-b-[1.5px] after:rotate-45" />
                           <span class="text-[10px] uppercase tracking-widest text-neutral-500 group-hover:text-black transition-colors">Hide Sold Out</span>
                        </label>
                      </div>
                    </details>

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

                <div class="flex-1">
                  {productsByCategory.length === 0 ? (
                    <div class="text-center py-20 border border-neutral-100 bg-neutral-50/50">
                      <p class="text-[11px] uppercase tracking-widest text-neutral-400">No products match your filters.</p>
                    </div>
                  ) : (
                    <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-12">
                      {productsByCategory.map((p: any) => {
                        let imgs = [];
                        try { imgs = JSON.parse(p.images_json || '[]'); } catch(e){}
                        const displayImg = imgs.length > 0 ? imgs[0] : '/placeholder.png';

                        const hasDiscount = Boolean(p.discount_percent && p.discount_percent > 0);
                        const finalPrice = hasDiscount ? p.price - (p.price * (p.discount_percent / 100)) : p.price;
                        const isSoldOut = p.stock <= 0;

                        return (
                          <div class="group relative flex flex-col bg-white">
                            <div class="absolute top-4 left-4 z-20 pointer-events-none">
                              {hasDiscount ? (
                                <div class="bg-red-600 text-white text-[8px] font-bold px-2.5 py-1 uppercase tracking-[0.2em] shadow-sm">
                                  {p.discount_percent}% OFF
                                </div>
                              ) : null}
                            </div>

                            <button 
                              type="button" 
                              onclick={`window.toggleWishlist('${p.id}')`} 
                              class="absolute top-4 right-4 z-20 p-2 bg-white/80 backdrop-blur-sm rounded-full transition-all duration-300 hover:bg-white hover:text-red-500 hover:scale-110 shadow-sm opacity-0 group-hover:opacity-100" 
                              aria-label="Add to Wishlist"
                            >
                              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path 
                                  id={`wishlist-icon-${p.id}`} 
                                  stroke-linecap="round" 
                                  stroke-linejoin="round" 
                                  stroke-width="1.2" 
                                  d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" 
                                  fill={p.is_wishlisted ? "red" : "none"}
                                  stroke={p.is_wishlisted ? "red" : "currentColor"}
                                />
                              </svg>
                            </button>

                            <a href={`/shop/${p.slug}`} class="flex flex-col h-full relative z-10">
                              <div class="aspect-[4/5] overflow-hidden bg-[#f9f9f9] mb-6 relative border border-neutral-100">
                                  <img src={displayImg} class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-1000" alt={p.name} />
                                  {isSoldOut ? (
                                    <div class="absolute inset-0 bg-white/60 backdrop-blur-[2px] flex items-center justify-center">
                                       <span class="text-black text-[10px] font-bold uppercase tracking-[0.4em] border border-black px-4 py-2 bg-white">Sold Out</span>
                                    </div>
                                  ) : null}
                              </div>

                              <div class="space-y-2 text-center px-2 flex-1 flex flex-col justify-between">
                                <div>
                                  <h4 class="text-[10px] uppercase font-bold tracking-[0.15em] line-clamp-2 min-h-[30px] leading-relaxed">{p.name}</h4>
                                  <p class="text-[9px] uppercase tracking-[0.2em] text-neutral-400 mt-1">{p.brand || siteTitle}</p>
                                </div>
                                <div class="pt-2 flex items-center justify-center gap-3">
                                  {hasDiscount ? (
                                    <>
                                      <span class="text-[10px] text-neutral-300 line-through decoration-neutral-300">{formatIDR(p.price)}</span>
                                      <span class="text-[11px] font-bold text-red-600 tracking-tight">{formatIDR(finalPrice)}</span>
                                    </>
                                  ) : (
                                    <span class="text-[11px] font-bold tracking-tight">{formatIDR(p.price)}</span>
                                  )}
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
            </div>
          )}
        </main>
        {/* ==========================================
           ZOOM OVERLAY: FULLSCREEN VIEW
           ========================================== */}
        <div id="zoom-overlay" class="fixed inset-0 bg-white z-[500] hidden flex flex-col overflow-hidden">
          <div class="p-4 flex justify-end absolute top-0 right-0 z-[520]">
            <button onclick="window.closeZoom()" class="p-4 hover:rotate-90 transition-transform text-neutral-400 hover:text-black">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path d="M6 18L18 6M6 6l12 12" stroke-width="1.5"/>
              </svg>
            </button>
          </div>
          <div class="flex-1 flex flex-row items-center justify-center h-full w-full px-6 md:px-20 gap-16">
            <div class="hidden md:flex flex-col items-center w-20 gap-4">
              <div class="swiper zoom-thumb-swiper h-[600px] w-full">
                <div class="swiper-wrapper">
                  {(product ? images : []).map((img: string, i: number) => (
                    <div key={i} class="swiper-slide !h-20 !w-20 cursor-pointer border border-neutral-100 hover:border-black transition-all bg-white overflow-hidden">
                      <img src={img} class="w-full h-full object-cover aspect-square" alt="zoom thumb" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div class="flex-1 flex items-center justify-center relative h-full w-full max-w-[800px]">
              <div class="swiper zoom-main-swiper h-full w-full">
                <div class="swiper-wrapper">
                  {(product ? images : []).map((img: string, idx: number) => (
                    <div key={idx} class="swiper-slide flex items-center justify-center h-full w-full">
                      <img src={img} class="w-full h-full object-contain aspect-square shadow-2xl" alt="zoom main" />
                    </div>
                  ))}
                </div>
                <div class="swiper-button-next !text-black !right-[-60px] !top-1/2 !-translate-y-1/2"></div>
                <div class="swiper-button-prev !text-black !left-[-60px] !top-1/2 !-translate-y-1/2"></div>
              </div>
            </div>
          </div>
        </div>

        {/* ==========================================
           FOOTER: LUXURY BLACK THEME
           ========================================== */}
        <footer class="w-full bg-black py-24 px-6 mt-[10px]">
          <div class="max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-20 text-left">
            {footerData.columns?.map((col: any) => (
              <div class="space-y-8">
                {col.image && (
                  <div class="mb-6">
                    <img src={col.image} class="h-10 md:h-12 object-contain brightness-0 invert" alt={col.title} />
                  </div>
                )}
                <h5 class="text-[11px] font-bold uppercase tracking-[0.4em] text-white">{col.title}</h5>
                {col.text && (
                  <div class="text-[11px] leading-relaxed font-light max-w-[280px] text-white" dangerouslySetInnerHTML={{ __html: col.text }} />
                )}
                {col.links && col.links.length > 0 && (
                  <ul class="space-y-5">
                    {col.links.map((lnk: any) => (
                      <li>
                        <a href={lnk.url} class="text-[11px] uppercase tracking-[0.1em] hover:pl-2 transition-all block text-white">{lnk.name}</a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          <div class="max-w-[1200px] mx-auto mt-24 pt-12 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-6">
             <span class="text-[11px] font-bold uppercase tracking-widest text-white">&copy; {new Date().getFullYear()} {siteTitle}.</span>
             <div class="flex gap-8 text-[11px] font-bold uppercase tracking-widest text-white">
               <a href="/terms" class="hover:opacity-50">Terms</a>
               <a href="/privacy" class="hover:opacity-50">Privacy</a>
             </div>
          </div>
        </footer>

        <script src="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js"></script>
        <script dangerouslySetInnerHTML={{ __html: `
          let mSw, tSw, zmSw, ztSw, relSw;
          
          /* ========== FIX: HARGA DISKON KETIKA DIBELI (MASUK KERANJANG) ========== */
          const pObj = ${product ? JSON.stringify({ 
             id: product.id, 
             name: product.name, 
             brand: product.brand, 
             price: (product.discount_percent && product.discount_percent > 0) ? product.price - (product.price * (product.discount_percent / 100)) : product.price, 
             image: images[0] 
          }) : 'null'};

          const formatIDR = (p) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(p);

          const showLoginPopup = () => {
              const existing = document.getElementById('login-popup-modal');
              if(existing) existing.remove();
              const modalHtml = '<div id="login-popup-modal" class="fixed inset-0 z-[400] flex items-center justify-center bg-black/60 backdrop-blur-sm opacity-0 transition-opacity duration-300">' +
                                '<div class="bg-white p-10 text-center max-w-sm w-[90%] shadow-2xl transform scale-95 transition-transform duration-300 border border-neutral-100 relative">' +
                                '<button onclick="document.getElementById(\\'login-popup-modal\\').classList.remove(\\'opacity-100\\'); setTimeout(() => document.getElementById(\\'login-popup-modal\\').remove(), 300)" class="absolute top-4 right-4 text-neutral-400 hover:text-black transition-colors">' +
                                '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M6 18L18 6M6 6l12 12"></path></svg></button>' +
                                '<svg class="w-10 h-10 mx-auto mb-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"></path></svg>' +
                                '<h3 class="text-xl font-serif italic uppercase tracking-[0.1em] mb-2">Login Required</h3>' +
                                '<p class="text-[10px] uppercase tracking-widest text-neutral-400 mb-8 leading-relaxed">You must login to add wishlists and save your favorite pieces.</p>' +
                                '<div class="flex flex-col gap-3">' +
                                '<a href="/login" class="w-full bg-black text-white text-[10px] font-bold uppercase tracking-[0.3em] py-4 hover:bg-neutral-800 transition">Sign In</a>' +
                                '<button onclick="document.getElementById(\\'login-popup-modal\\').classList.remove(\\'opacity-100\\'); setTimeout(() => document.getElementById(\\'login-popup-modal\\').remove(), 300)" class="w-full border border-neutral-200 text-[10px] font-bold uppercase tracking-[0.3em] py-4 hover:border-black transition">Cancel</button>' +
                                '</div></div></div>';
              document.body.insertAdjacentHTML('beforeend', modalHtml);
              setTimeout(() => {
                  const modal = document.getElementById('login-popup-modal');
                  if(modal) { modal.classList.add('opacity-100'); modal.querySelector('div').classList.replace('scale-95', 'scale-100'); }
              }, 10);
          };

          window.toggleWishlist = async (e, productId) => {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            try {
              const res = await fetch('/api/wishlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ product_id: productId })
              });
              const data = await res.json().catch(() => ({}));
              if (res.status === 401 || (data.error && data.error.includes('user_id'))) {
                showLoginPopup();
                return;
              } 
              if (res.ok && data.success !== false) {
                const icon = document.getElementById('wishlist-icon-' + productId);
                if (icon) {
                  if (data.is_wishlisted) {
                    icon.setAttribute('fill', 'red');
                    icon.setAttribute('stroke', 'red');
                  } else {
                    icon.setAttribute('fill', 'none');
                    icon.setAttribute('stroke', 'currentColor');
                  }
                }
                console.log(data.message || 'Wishlist updated');
              } else {
                alert(data.error || 'Failed to update wishlist.');
              }
            } catch(err) { console.error('Wishlist Error:', err); }
          };

          window.updateCartUI = () => {
            const cart = JSON.parse(localStorage.getItem('premium_cart')) || [];
            const count = cart.reduce((sum, item) => sum + item.quantity, 0);
            document.querySelectorAll('.cart-badge').forEach(el => el.textContent = count);
            
            const emptyState = document.getElementById('cart-empty-state');
            const itemsContainer = document.getElementById('cart-items-list');
            const subtotalEl = document.getElementById('cart-subtotal');
            const checkoutBtn = document.getElementById('cart-checkout-btn');

            if (!emptyState) return;

            if (cart.length === 0) {
              emptyState.style.display = 'flex';
              itemsContainer.style.display = 'none';
              subtotalEl.textContent = 'Rp 0';
              checkoutBtn.classList.add('opacity-30', 'cursor-not-allowed');
              checkoutBtn.onclick = (e) => e.preventDefault();
            } else {
              emptyState.style.display = 'none';
              let total = 0; let html = '';
              cart.forEach((item, idx) => {
                total += item.price * item.quantity;
                html += \`
                  <div class="flex items-center gap-4 border-b border-neutral-100 py-4">
                    <img src="\${item.image}" class="w-16 h-20 object-cover border border-neutral-50" />
                    <div class="flex-1 space-y-1">
                      <h4 class="text-[10px] font-bold uppercase tracking-widest line-clamp-1">\${item.name}</h4>
                      <p class="text-[9px] uppercase tracking-widest text-neutral-400">\${item.brand}</p>
                      <div class="flex items-center gap-3 mt-2">
                        <button onclick="window.updateQty(\${idx}, -1)" class="p-1 hover:text-neutral-400 transition">-</button>
                        <span class="text-[10px]">\${item.quantity}</span>
                        <button onclick="window.updateQty(\${idx}, 1)" class="p-1 hover:text-neutral-400 transition">+</button>
                      </div>
                    </div>
                    <div class="text-[10px] font-bold tracking-widest">\${formatIDR(item.price * item.quantity)}</div>
                    <button onclick="window.removeCartItem(\${idx})" class="p-2 text-neutral-300 hover:text-red-500 transition">×</button>
                  </div>
                \`;
              });
              itemsContainer.innerHTML = html;
              itemsContainer.style.display = 'block';
              subtotalEl.textContent = formatIDR(total);
              checkoutBtn.classList.remove('opacity-30', 'cursor-not-allowed');
              checkoutBtn.onclick = () => window.location.href = '/checkout';
            }
          };

          window.addToCart = (product) => {
            let cart = JSON.parse(localStorage.getItem('premium_cart')) || [];
            const existing = cart.find(item => item.id === product.id);
            if (existing) { existing.quantity += 1; } else { cart.push({ ...product, quantity: 1 }); }
            localStorage.setItem('premium_cart', JSON.stringify(cart));
            window.updateCartUI();
          };

          window.updateQty = (idx, delta) => {
            let cart = JSON.parse(localStorage.getItem('premium_cart')) || [];
            if(cart[idx]) { cart[idx].quantity += delta; if(cart[idx].quantity <= 0) cart.splice(idx, 1); localStorage.setItem('premium_cart', JSON.stringify(cart)); window.updateCartUI(); }
          };

          window.removeCartItem = (idx) => {
            let cart = JSON.parse(localStorage.getItem('premium_cart')) || []; cart.splice(idx, 1); localStorage.setItem('premium_cart', JSON.stringify(cart)); window.updateCartUI();
          };

          function initInteractions() {
            const q = (s) => document.querySelector(s);
            const openCart = () => { q('#cart-overlay').classList.add('overlay-visible'); q('#cart-drawer').classList.add('drawer-open'); document.body.style.overflow = 'hidden'; };
            const closeCart = () => { q('#cart-overlay').classList.remove('overlay-visible'); q('#cart-drawer').classList.remove('drawer-open'); document.body.style.overflow = 'auto'; };
            const openMenu = () => { q('#mobile-menu-overlay').classList.add('overlay-visible'); q('#mobile-menu-drawer').classList.add('drawer-open'); document.body.style.overflow = 'hidden'; };
            const closeMenu = () => { q('#mobile-menu-overlay').classList.remove('overlay-visible'); q('#mobile-menu-drawer').classList.remove('drawer-open'); document.body.style.overflow = 'auto'; };

            if(q('#cart-trigger-desktop')) q('#cart-trigger-desktop').onclick = openCart;
            if(q('#cart-close')) q('#cart-close').onclick = closeCart;
            if(q('#cart-close-empty')) q('#cart-close-empty').onclick = closeCart;
            if(q('#cart-overlay')) q('#cart-overlay').onclick = (e) => { if(e.target === q('#cart-overlay')) closeCart(); };
            
            if(q('#mobile-menu-open')) q('#mobile-menu-open').onclick = openMenu;
            if(q('#mobile-menu-close')) q('#mobile-menu-close').onclick = closeMenu;
            if(q('#mobile-menu-overlay')) q('#mobile-menu-overlay').onclick = (e) => { if(e.target === q('#mobile-menu-overlay')) closeMenu(); };

            const btn = document.getElementById('add-to-bag-btn');
            if (btn && pObj) { btn.onclick = () => { window.addToCart(pObj); openCart(); }; }
          }

          /* ========== FIX: MENYALAKAN SWIPER RELATED PRODUCTS DENGAN 5 CARDS ========== */
          function initRelatedProducts() {
            if (!document.querySelector('.related-products-swiper')) return;
            relSw = new Swiper('.related-products-swiper', {
              slidesPerView: 2.2, // Tampilkan sedikit ujung kartu selanjutnya di mobile
              spaceBetween: 16,
              navigation: {
                nextEl: '.swiper-button-next-related',
                prevEl: '.swiper-button-prev-related',
              },
              breakpoints: {
                768: { slidesPerView: 3, spaceBetween: 20 },
                1024: { slidesPerView: 5, spaceBetween: 24 }, // Tampilkan 5 card untuk desktop
                1280: { slidesPerView: 5, spaceBetween: 24 }
              }
            });
          }

          function initProductGallery() {
            if(!document.querySelector('.product-thumb-swiper')) return;
            const isMob = window.innerWidth < 768;
            tSw = new Swiper(".product-thumb-swiper", { 
              direction: isMob ? 'horizontal' : 'vertical', 
              spaceBetween: 10, 
              slidesPerView: 'auto', 
              mousewheel: true,
              navigation: { nextEl: "#t-next", prevEl: "#t-prev" },
              watchSlidesProgress: true, 
              freeMode: true 
            });
            mSw = new Swiper(".product-main-swiper", { 
              spaceBetween: 0, 
              navigation: { nextEl: ".swiper-button-next", prevEl: ".swiper-button-prev" }, 
              thumbs: { swiper: tSw } 
            });
            ztSw = new Swiper(".zoom-thumb-swiper", { 
              direction: 'vertical', 
              spaceBetween: 15, 
              slidesPerView: 'auto', 
              mousewheel: true,
              watchSlidesProgress: true, 
              freeMode: true 
            });
            zmSw = new Swiper(".zoom-main-swiper", { 
              centeredSlides: true, 
              slidesPerView: 1, 
              navigation: { nextEl: ".swiper-button-next", prevEl: ".swiper-button-prev" }, 
              thumbs: { swiper: ztSw }, 
              keyboard: { enabled: true } 
            });
          }
          
          document.addEventListener('DOMContentLoaded', () => {
            initProductGallery(); 
            initInteractions();
            initRelatedProducts(); // Panggil Inisialisasi Related Swiper
            window.updateCartUI();
          });

          window.addEventListener('resize', () => { 
            if(tSw) tSw.destroy(); 
            if(relSw) relSw.destroy();
            initProductGallery(); 
            initRelatedProducts();
          });
          
          window.openZoom = (i) => { 
            const overlay = document.getElementById('zoom-overlay');
            overlay.classList.remove('hidden'); 
            document.body.style.overflow = 'hidden'; 
            zmSw.update(); 
            ztSw.update(); 
            zmSw.slideTo(i, 0); 
          };
          window.closeZoom = () => { 
            document.getElementById('zoom-overlay').classList.add('hidden'); 
            document.body.style.overflow = ''; 
          };
        `}} />
      </body>
    </html>
  );
});