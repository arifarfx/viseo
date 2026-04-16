import { createRoute } from 'honox/factory';

export default createRoute(async (c) => {
  const id = c.req.param('id');
  const db = c.env.DB;

  let siteTitle = 'System Builder';
  try {
    const storeSettingsRow: any = await db.prepare("SELECT config_json FROM store_settings WHERE id = 'GLOBAL'").first();
    if (storeSettingsRow && storeSettingsRow.config_json) {
      const parsedSettings = JSON.parse(storeSettingsRow.config_json);
      siteTitle = parsedSettings.store_name || parsedSettings.site_title || 'System Builder';
    }
  } catch (e) {}

  const widget: any = await db.prepare("SELECT * FROM frontpage_widgets WHERE id = ?").bind(id).first();
  if (!widget) return c.redirect('/admin/page-builder');
  
  const data = JSON.parse(widget.content_json || '{}');

  return c.render(
    <div class="max-w-[1200px] mx-auto py-10 px-6 pb-40">
      <div class="flex items-center justify-between mb-12 border-b border-neutral-100 pb-8">
        <div class="flex items-center gap-4">
          <a href={`/admin/page-builder?page_id=${widget.page_id}`} class="text-neutral-400 text-[10px] font-bold uppercase tracking-widest hover:text-black transition-colors">
            ← Back
          </a>
          <h1 class="text-2xl font-serif italic uppercase tracking-widest">Header & Navigation</h1>
        </div>
      </div>

      <form id="header-form" class="space-y-12">
        <input type="hidden" name="id" value={widget.id} />

        <div class="grid grid-cols-1 md:grid-cols-2 gap-12 border-b border-neutral-100 pb-12">
           <div class="space-y-6">
              <h3 class="text-[11px] font-bold uppercase tracking-[0.3em] border-b border-neutral-100 pb-3">Desktop Logo</h3>
              <div>
                <label class="block text-[10px] uppercase tracking-widest text-neutral-500 mb-2">Logo Image URL</label>
                {/* FIX: Menggunakan 'value' bukan 'defaultValue' */}
                <input type="text" name="logo_desktop" value={data.logo_desktop || data.logo || ''} class="w-full border border-neutral-300 p-4 text-[11px] outline-none focus:border-black transition-colors" placeholder="https://..." />
              </div>
              <div>
                <label class="block text-[10px] uppercase tracking-widest text-neutral-500 mb-2">Logo Width (Desktop)</label>
                {/* FIX: Menggunakan 'value' */}
                <input type="text" name="logo_width_desktop" value={data.logo_width_desktop || '200px'} class="w-full border border-neutral-300 p-4 text-[11px] outline-none focus:border-black transition-colors" placeholder="e.g., 200px" />
              </div>
           </div>
           <div class="space-y-6">
              <h3 class="text-[11px] font-bold uppercase tracking-[0.3em] border-b border-neutral-100 pb-3">Mobile Logo & Favicon</h3>
              <div>
                <label class="block text-[10px] uppercase tracking-widest text-neutral-500 mb-2">Logo Image URL</label>
                <input type="text" name="logo_mobile" value={data.logo_mobile || ''} class="w-full border border-neutral-300 p-4 text-[11px] outline-none focus:border-black transition-colors" placeholder="https://..." />
              </div>
              <div>
                <label class="block text-[10px] uppercase tracking-widest text-neutral-500 mb-2">Logo Width (Mobile)</label>
                <input type="text" name="logo_width_mobile" value={data.logo_width_mobile || '45px'} class="w-full border border-neutral-300 p-4 text-[11px] outline-none focus:border-black transition-colors" placeholder="e.g., 45px" />
              </div>
           </div>
        </div>

        <div class="space-y-6 border-b border-neutral-100 pb-12">
           <h3 class="text-[11px] font-bold uppercase tracking-[0.3em] border-b border-neutral-100 pb-3">Top Bar Announcement</h3>
           <input type="text" name="top_bar_text" value={data.top_bar_text || ''} class="w-full border border-neutral-300 p-4 text-[11px] outline-none focus:border-black transition-colors" placeholder="e.g., Need Help? WA: +65 81234567890" />
        </div>

        <div class="space-y-6 border-b border-neutral-100 pb-12">
          <h3 class="text-[11px] font-bold uppercase tracking-[0.3em] border-b border-neutral-100 pb-3">Quick Toggles</h3>
          <div class="flex gap-8">
            <label class="flex items-center gap-3 cursor-pointer">
              {/* FIX: Menggunakan 'checked' bukan 'defaultChecked' */}
              <input type="checkbox" name="show_search" checked={data.show_search !== false} class="w-4 h-4 accent-black" />
              <span class="text-[10px] uppercase tracking-widest">Show Search Box</span>
            </label>
            <label class="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" name="show_cart" checked={data.show_cart !== false} class="w-4 h-4 accent-black" />
              <span class="text-[10px] uppercase tracking-widest">Show Cart Icon</span>
            </label>
          </div>
        </div>

        <div class="space-y-6">
          <div class="flex justify-between items-center border-b border-neutral-100 pb-3">
             <h3 class="text-[11px] font-bold uppercase tracking-[0.3em]">Mega Menu Navigation</h3>
             <button type="button" onclick="window.addCategory()" class="bg-black text-white px-4 py-2 text-[9px] font-bold uppercase tracking-widest hover:bg-neutral-800 transition">Add Root Menu</button>
          </div>
          
          <div id="menu-editor" class="space-y-8 bg-neutral-50 p-6 border border-neutral-200">
            {/* RENDER VIA JS */}
          </div>
        </div>

        <div class="fixed bottom-0 left-0 w-full bg-white border-t border-neutral-200 p-6 z-50 flex justify-end">
          <div class="max-w-[1200px] w-full mx-auto flex justify-end">
            <button type="submit" class="bg-black text-white px-12 py-4 text-[10px] font-bold uppercase tracking-[0.3em] hover:bg-neutral-800 transition shadow-2xl">
              Save Header Settings
            </button>
          </div>
        </div>
      </form>

      <script dangerouslySetInnerHTML={{ __html: `
        let menuState = ${JSON.stringify(data.menu || [])};

        // Fungsi Global untuk Render Links
        window.renderLinks = (catIndex, colIndex) => {
          const links = menuState[catIndex].columns[colIndex].links || [];
          return links.map((link, linkIndex) => \`
            <div class="flex gap-2 mb-2 items-center">
              <input type="text" class="link-name flex-1 border border-neutral-300 p-2 text-[10px] outline-none" value="\${link.name}" placeholder="Link Name (Supports HTML like <b>Bold</b>)" oninput="window.updateLinkName(\${catIndex}, \${colIndex}, \${linkIndex}, this.value)" />
              <input type="text" class="link-url flex-1 border border-neutral-300 p-2 text-[10px] outline-none" value="\${link.url}" placeholder="URL" oninput="window.updateLinkUrl(\${catIndex}, \${colIndex}, \${linkIndex}, this.value)" />
              <button type="button" onclick="window.removeLink(\${catIndex}, \${colIndex}, \${linkIndex})" class="p-2 text-red-500 hover:text-red-700">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </button>
            </div>
          \`).join('');
        };

        // Fungsi Global untuk Render Menu Utama
        window.render = () => {
          const container = document.getElementById('menu-editor');
          if(menuState.length === 0) {
            container.innerHTML = '<p class="text-[10px] uppercase tracking-widest text-neutral-400 text-center py-10">No navigation items added.</p>';
            return;
          }

          container.innerHTML = menuState.map((cat, catIndex) => \`
            <div class="border border-neutral-200 bg-white p-6 relative">
              <button type="button" onclick="window.removeCategory(\${catIndex})" class="absolute top-4 right-4 text-red-500 hover:text-red-700">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </button>
              
              <div class="grid grid-cols-2 gap-6 mb-6 pr-12 border-b border-neutral-100 pb-6">
                <div>
                  <label class="block text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-2">Category Title (Supports HTML)</label>
                  <input type="text" class="w-full border border-neutral-300 p-3 text-[11px] outline-none focus:border-black transition-colors" value="\${cat.title}" oninput="window.updateCatTitle(\${catIndex}, this.value)" placeholder="e.g., <b>WOMEN</b>" />
                </div>
                <div>
                  <label class="block text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-2">Category URL</label>
                  <input type="text" class="w-full border border-neutral-300 p-3 text-[11px] outline-none focus:border-black transition-colors" value="\${cat.url}" oninput="window.updateCatUrl(\${catIndex}, this.value)" placeholder="/shop/women" />
                </div>
              </div>

              <div class="space-y-4">
                <div class="flex justify-between items-center">
                  <h4 class="text-[10px] font-bold uppercase tracking-widest text-neutral-800">Mega Menu Columns</h4>
                  <button type="button" onclick="window.addColumn(\${catIndex})" class="text-[9px] font-bold uppercase tracking-widest text-black border border-black px-3 py-1 hover:bg-black hover:text-white transition">+ Add Column</button>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  \${(cat.columns || []).map((col, colIndex) => \`
                    <div class="border border-neutral-200 p-4 bg-neutral-50 relative">
                      <button type="button" onclick="window.removeColumn(\${catIndex}, \${colIndex})" class="absolute top-2 right-2 text-red-500 hover:text-red-700">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
                      </button>
                      
                      <div class="mb-4 pr-8">
                         <input type="text" class="w-full border border-neutral-300 p-2 text-[10px] outline-none mb-2 font-bold" value="\${col.heading}" placeholder="Column Heading (Supports HTML)" oninput="window.updateColHeading(\${catIndex}, \${colIndex}, this.value)" />
                         <input type="text" class="w-full border border-neutral-300 p-2 text-[10px] outline-none" value="\${col.heading_url || ''}" placeholder="Heading Link URL (Optional)" oninput="window.updateColHeadingUrl(\${catIndex}, \${colIndex}, this.value)" />
                      </div>

                      <div class="space-y-2 pl-2 border-l-2 border-neutral-200">
                        \${window.renderLinks(catIndex, colIndex)}
                      </div>
                      <button type="button" onclick="window.addLink(\${catIndex}, \${colIndex})" class="mt-3 text-[9px] font-bold uppercase tracking-widest text-neutral-500 hover:text-black transition">+ Add Link</button>
                    </div>
                  \`).join('')}
                </div>
              </div>
            </div>
          \`).join('');
        }

        // --- STATE UPDATE FUNCTIONS --- //
        window.updateCatTitle = (catIndex, val) => { menuState[catIndex].title = val; };
        window.updateCatUrl = (catIndex, val) => { menuState[catIndex].url = val; };
        window.updateColHeading = (catIndex, colIndex, val) => { menuState[catIndex].columns[colIndex].heading = val; };
        window.updateColHeadingUrl = (catIndex, colIndex, val) => { menuState[catIndex].columns[colIndex].heading_url = val; };
        window.updateLinkName = (catIndex, colIndex, linkIndex, val) => { menuState[catIndex].columns[colIndex].links[linkIndex].name = val; };
        window.updateLinkUrl = (catIndex, colIndex, linkIndex, val) => { menuState[catIndex].columns[colIndex].links[linkIndex].url = val; };

        // --- CRUD FUNCTIONS --- //
        window.addCategory = () => { menuState.push({ title: '', url: '', columns: [] }); render(); };
        window.removeCategory = (idx) => { menuState.splice(idx, 1); render(); };
        window.addColumn = (catIdx) => { 
          if(!menuState[catIdx].columns) menuState[catIdx].columns = [];
          menuState[catIdx].columns.push({ heading: '', heading_url: '', links: [] }); 
          render(); 
        };
        window.removeColumn = (catIdx, colIdx) => { menuState[catIdx].columns.splice(colIdx, 1); render(); };
        window.addLink = (catIdx, colIdx) => {
          if(!menuState[catIdx].columns[colIdx].links) menuState[catIdx].columns[colIdx].links = [];
          menuState[catIdx].columns[colIdx].links.push({ name: '', url: '' });
          render();
        };
        window.removeLink = (catIdx, colIdx, linkIdx) => { menuState[catIdx].columns[colIdx].links.splice(linkIdx, 1); render(); };

        // Inisialisasi Render Pertama Kali
        document.addEventListener('DOMContentLoaded', () => {
          window.render();
        });

        // Simpan Data
        document.getElementById('header-form').onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const logoMobileUrl = fd.get('logo_mobile');

          const payload = {
            id: fd.get('id'),
            title: 'Main Site Navigation',
            content_json: JSON.stringify({
              logo: fd.get('logo_desktop'),
              logo_desktop: fd.get('logo_desktop'),
              logo_width_desktop: fd.get('logo_width_desktop'),
              logo_mobile: logoMobileUrl,
              logo_width_mobile: fd.get('logo_width_mobile'),
              favicon: logoMobileUrl,
              top_bar_text: fd.get('top_bar_text'),
              show_cart: fd.get('show_cart') === 'on',
              show_search: fd.get('show_search') === 'on',
              menu: menuState
            })
          };

          try {
            const res = await fetch('/api/page-builder/update', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            if(res.ok) { window.location.href = \`/admin/page-builder?page_id=${widget.page_id}\`; }
            else { alert('Failed to save header settings'); }
          } catch(err) {
            console.error(err);
            alert('An error occurred');
          }
        };
      `}} />
    </div>,
    { title: "Edit Header Widget | Admin" }
  );
});