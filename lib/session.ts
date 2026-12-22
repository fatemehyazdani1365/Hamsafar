import { cookies } from 'next/headers';
import { userFromSession } from './store';
import type { User } from './types';

export const SESSION_COOKIE = 'ds_session';

export async function currentUser(): Promise<User | undefined> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return undefined;
  return await userFromSession(token);
}
