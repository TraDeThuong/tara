import type {
  AuthSessionData,
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
} from '@tara/contracts';
import { ApiClientError } from '~/types/api';

/**
 * SSR-safe authentication composable backed by HttpOnly session cookies.
 * Uses Nuxt `useState` so authenticated user state hydrates cleanly from SSR to client.
 */
export function useAuth() {
  const api = useApi();
  const user = useState<AuthUser | null>('auth-user', () => null);
  const initialized = useState<boolean>('auth-initialized', () => false);
  const isAuthenticated = computed(() => Boolean(user.value));

  async function fetchMe(force = false): Promise<AuthUser | null> {
    if (!force && initialized.value && user.value) {
      return user.value;
    }

    try {
      const data = await api.requestData<AuthSessionData>('/api/v1/admin/auth/me');
      user.value = data.user;
      initialized.value = true;
      return data.user;
    } catch (error) {
      user.value = null;
      initialized.value = error instanceof ApiClientError && error.statusCode === 401;
      return null;
    }
  }

  async function login(payload: LoginPayload): Promise<AuthUser> {
    const data = await api.requestData<AuthSessionData>('/api/v1/admin/auth/login', {
      method: 'POST',
      body: payload,
    });
    user.value = data.user;
    initialized.value = true;
    return data.user;
  }

  /**
   * Change the password. The API revokes every session and sets a rotated cookie,
   * which the browser stores automatically, so this tab stays signed in.
   */
  async function changePassword(payload: ChangePasswordPayload): Promise<AuthUser> {
    const data = await api.requestData<AuthSessionData>('/api/v1/admin/auth/change-password', {
      method: 'POST',
      body: payload,
    });
    user.value = data.user;
    initialized.value = true;
    return data.user;
  }

  async function logout(): Promise<void> {
    try {
      await api.requestRaw<void>('/api/v1/admin/auth/logout', {
        method: 'POST',
      });
    } finally {
      user.value = null;
      initialized.value = true;
    }

    await navigateTo('/admin/login');
  }

  return {
    user,
    initialized,
    isAuthenticated,
    fetchMe,
    login,
    changePassword,
    logout,
  };
}
