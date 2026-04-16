import { createRoute } from 'honox/factory';
import { getAuthUser, createToken, setAuthCookie } from '../../utils/auth';

export const POST = createRoute(async (c) => {
  const formData = await c.req.parseBody();
  const username = formData.username as string;
  const password = formData.password as string;

  // Validasi menggunakan Environment Variables (seperti basic auth Anda sebelumnya)
  if (username === c.env.ADMIN_USERNAME && password === c.env.ADMIN_PASSWORD) {
    // Generate JWT token dengan role 'admin'
    const token = await createToken({ id: 'admin-super', username: username, role: 'admin' }, c.env.JWT_SECRET);
    setAuthCookie(c, token);
    return c.redirect('/admin');
  }
  
  return c.redirect('/admin/login?error=1');
});

export default createRoute(async (c) => {
  // Jika sudah login sebagai admin, tendang langsung ke dashboard admin
  const user = await getAuthUser(c);
  if (user && user.role === 'admin') return c.redirect('/admin');

  const error = c.req.query('error');

  return c.html(
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>Admin Area | viseo Luxury</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <script src="https://cdn.tailwindcss.com"></script>
        <style dangerouslySetInnerHTML={{ __html: `
          @import url('https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400..900;1,400..900&family=Inter:wght@100..900&display=swap');
          body { font-family: 'Inter', sans-serif; background: #fafafa; margin: 0; }
          .font-serif { font-family: 'Bodoni Moda', serif; }
        `}} />
      </head>
      <body class="flex flex-col min-h-screen items-center justify-center p-4">
        <div class="w-full max-w-md bg-white p-10 shadow-2xl border border-neutral-100">
          <div class="text-center mb-10">
            <h1 class="text-3xl font-serif italic tracking-widest uppercase mb-2">Admin Portal</h1>
            <p class="text-[10px] text-neutral-400 uppercase tracking-widest">Restricted Access</p>
          </div>

          {error && (
            <div class="bg-red-50 text-red-600 text-[10px] p-4 text-center mb-6 font-bold uppercase tracking-widest border border-red-100">
              Invalid admin credentials.
            </div>
          )}

          <form method="POST" class="space-y-6">
            <div class="space-y-2">
              <label class="block text-[9px] font-bold uppercase tracking-widest text-neutral-400">Username</label>
              <input 
                type="text" 
                name="username" 
                required 
                class="w-full border-b border-neutral-200 py-3 outline-none focus:border-black transition text-sm bg-transparent" 
                placeholder="Admin Username" 
              />
            </div>
            <div class="space-y-2">
              <label class="block text-[9px] font-bold uppercase tracking-widest text-neutral-400">Password</label>
              <input 
                type="password" 
                name="password" 
                required 
                class="w-full border-b border-neutral-200 py-3 outline-none focus:border-black transition text-sm bg-transparent" 
                placeholder="••••••••" 
              />
            </div>
            <button 
              type="submit" 
              class="w-full bg-black text-white py-4 text-[10px] font-bold tracking-[0.3em] uppercase hover:bg-neutral-800 transition shadow-lg mt-4">
              Secure Login
            </button>
          </form>
          
          <div class="mt-8 text-center border-t border-neutral-100 pt-8">
             <a href="/" class="text-[10px] text-neutral-400 tracking-widest uppercase hover:text-black transition">← Back to Storefront</a>
          </div>
        </div>
      </body>
    </html>
  );
});