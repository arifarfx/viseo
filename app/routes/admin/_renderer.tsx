import { jsxRenderer } from 'hono/jsx-renderer';

export default jsxRenderer(({ children, title }) => {
  return (
    <html lang="id">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{title || 'Admin Panel | viseo Luxury'}</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <style dangerouslySetInnerHTML={{ __html: `
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700&display=swap');
          body { font-family: 'Inter', sans-serif; background-color: #f9f9f9; }
          .mobile-drawer { transform: translateX(-100%); transition: transform 0.3s cubic-bezier(0.4,0,0.2,1); }
          .mobile-drawer.open { transform: translateX(0); }
        `}} />
      </head>
      <body class="flex flex-col md:flex-row min-h-screen">

        {/* ========= MOBILE TOP BAR (only on mobile) ========= */}
        <div class="md:hidden bg-black text-white flex items-center justify-between px-5 py-4 sticky top-0 z-50 shadow-lg">
          <h1 class="text-base font-bold uppercase tracking-[0.3em]">viseo<span class="font-light italic text-neutral-500">Adm</span></h1>
          <button id="admin-menu-open" class="p-2 rounded">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
        </div>

        {/* ========= MOBILE DRAWER OVERLAY ========= */}
        <div id="admin-overlay" class="md:hidden fixed inset-0 bg-black/60 z-40 hidden" onclick="document.getElementById('admin-drawer').classList.remove('open'); this.classList.add('hidden'); document.body.style.overflow='auto';"></div>

        {/* ========= MOBILE SIDE DRAWER ========= */}
        <div id="admin-drawer" class="md:hidden mobile-drawer fixed top-0 left-0 h-full w-72 bg-black text-white z-50 flex flex-col">
          <div class="p-6 border-b border-neutral-800 flex justify-between items-center">
            <h1 class="text-lg font-bold uppercase tracking-[0.3em]">viseo<span class="font-light italic text-neutral-500">Adm</span></h1>
            <button id="admin-menu-close" class="p-2 text-neutral-400 hover:text-white">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <nav class="flex-1 p-5 space-y-1 overflow-y-auto">
            <a href="/admin" class="flex items-center gap-3 py-3 px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" /></svg>
              Dashboard
            </a>
            <div class="pt-4 pb-1 text-[8px] font-bold text-neutral-500 uppercase tracking-[0.2em] px-4">Management</div>
            <a href="/admin/products" class="flex items-center gap-3 py-3 px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" /></svg>
              Products
            </a>
            <a href="/admin/categories" class="flex items-center gap-3 py-3 px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" /></svg>
              Categories
            </a>
            <a href="/admin/orders" class="flex items-center gap-3 py-3 px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" /></svg>
              Orders
            </a>
            <a href="/admin/pages" class="flex items-center gap-3 py-3 px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded text-green-400">Pages</a>
            <div class="pt-4 pb-1 text-[8px] font-bold text-neutral-500 uppercase tracking-[0.2em] px-4">Customization</div>
            <a href="/admin/page-builder" class="flex items-center gap-3 py-3 px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">Page Builder</a>
            <a href="/admin/media" class="flex items-center gap-3 py-3 px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">Media Library</a>
            <a href="/admin/settings" class="flex items-center gap-3 py-3 px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">Settings</a>
          </nav>
          <div class="p-5 border-t border-neutral-800 space-y-1">
            <a href="/" target="_blank" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-white transition">View Website ↗</a>
            <a href="/admin/logout" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:bg-neutral-900 transition rounded">Logout</a>
          </div>
        </div>

        {/* ========= DESKTOP SIDEBAR (only md+) ========= */}
        <aside class="hidden md:flex w-64 bg-black text-white flex-col sticky top-0 h-screen shrink-0">
          <div class="p-8 border-b border-neutral-800">
            <h1 class="text-xl font-bold uppercase tracking-[0.3em]">viseo<span class="font-light italic text-neutral-500">Adm</span></h1>
          </div>
          <nav class="flex-1 p-6 space-y-2 overflow-y-auto">
            <a href="/admin" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">Dashboard</a>
            <div class="pt-4 pb-2 text-[8px] font-bold text-neutral-500 uppercase tracking-[0.2em] px-4">Management</div>
            <a href="/admin/products" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">Products</a>
            <a href="/admin/categories" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">Categories</a>
            <a href="/admin/orders" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">Orders</a>
            <a href="/admin/pages" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded text-green-400">Pages</a>
            <div class="pt-4 pb-2 text-[8px] font-bold text-neutral-500 uppercase tracking-[0.2em] px-4">Customization</div>
            <a href="/admin/page-builder" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">Page Builder</a>
            <a href="/admin/media" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">Media Library</a>
            <a href="/admin/settings" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-900 transition rounded">Settings</a>
          </nav>
          <div class="p-6 border-t border-neutral-800 flex flex-col space-y-2">
            <a href="/" target="_blank" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-white transition">View Website ↗</a>
            <a href="/admin/logout" class="block py-3 px-4 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:bg-neutral-900 transition rounded">Logout</a>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <main class="flex-1 overflow-y-auto p-4 md:p-10">
          {children}
        </main>

        {/* Mobile drawer toggle script */}
        <script dangerouslySetInnerHTML={{ __html: `
          document.getElementById('admin-menu-open').addEventListener('click', function() {
            document.getElementById('admin-drawer').classList.add('open');
            document.getElementById('admin-overlay').classList.remove('hidden');
            document.body.style.overflow = 'hidden';
          });
          document.getElementById('admin-menu-close').addEventListener('click', function() {
            document.getElementById('admin-drawer').classList.remove('open');
            document.getElementById('admin-overlay').classList.add('hidden');
            document.body.style.overflow = 'auto';
          });
        `}} />
      </body>
    </html>
  );
});