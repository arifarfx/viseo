import { createRoute } from 'honox/factory';
import { logoutUser } from '../utils/auth';

export default createRoute(async (c) => {
  logoutUser(c);
  return c.redirect('/login');
});
