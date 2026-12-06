export default defineNuxtRouteMiddleware(async (to) => {
  const { user, initialized, fetchMe } = useAuth();

  if (to.path === '/admin/login') {
    if (!initialized.value && !user.value) {
      await fetchMe();
    }
    if (user.value) {
      return navigateTo('/admin');
    }
    return;
  }

  if (!user.value) {
    await fetchMe();
  }

  if (!user.value) {
    if (to.fullPath && to.fullPath !== '/admin') {
      return navigateTo({
        path: '/admin/login',
        query: { redirect: to.fullPath },
      });
    }
    return navigateTo('/admin/login');
  }
});
