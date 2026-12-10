import { checkLogin, signToken } from '../lib/auth.js';
import { route, send } from '../lib/http.js';

export default route(['POST'], async ({ res, body }) => {
  const { username, password } = body;
  const user = typeof username === 'string' && typeof password === 'string' ? await checkLogin(username, password) : null;
  if (!user) return send(res, 401, { error: 'Wrong username or password.' });
  return send(res, 200, { token: await signToken(user), ...user });
}, { auth: false });
