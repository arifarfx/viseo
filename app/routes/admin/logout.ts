import { createRoute } from 'honox/factory';
import { logoutUser } from '../../utils/auth';

export default createRoute(async (c) => {
  // Menghapus cookie auth_token
  logoutUser(c);
  
  // Arahkan kembali ke halaman login admin
  return c.redirect('/admin/login');
});