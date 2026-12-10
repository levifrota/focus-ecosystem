import { nextTick, watch } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import type { createAppI18n } from '@focus/i18n';
import { useAuthStore } from '../stores/auth';

declare module 'vue-router' {
  interface RouteMeta {
    titleKey: string;
    public?: boolean;
  }
}

export function createAppRouter(i18n: ReturnType<typeof createAppI18n>) {
  const router = createRouter({
    history: createWebHistory(),
    routes: [
      {
        path: '/sign-in',
        name: 'sign-in',
        component: () => import('../views/SignInView.vue'),
        meta: { titleKey: 'auth.signIn', public: true },
      },
      {
        path: '/sign-up',
        name: 'sign-up',
        component: () => import('../views/SignUpView.vue'),
        meta: { titleKey: 'auth.createTitle', public: true },
      },
      {
        path: '/forgot-password',
        name: 'forgot-password',
        component: () => import('../views/ForgotPasswordView.vue'),
        meta: { titleKey: 'auth.forgotTitle', public: true },
      },
      {
        path: '/',
        name: 'timer',
        component: () => import('../views/TimerView.vue'),
        meta: { titleKey: 'nav.timer' },
      },
      {
        path: '/tasks',
        name: 'tasks',
        component: () => import('../views/TasksView.vue'),
        meta: { titleKey: 'nav.tasks' },
      },
      {
        path: '/habits',
        name: 'habits',
        component: () => import('../views/HabitsView.vue'),
        meta: { titleKey: 'nav.habits' },
      },
      {
        path: '/blocklists',
        name: 'blocklists',
        component: () => import('../views/BlocklistsView.vue'),
        meta: { titleKey: 'nav.blocklists' },
      },
      {
        path: '/insights',
        name: 'insights',
        component: () => import('../views/InsightsView.vue'),
        meta: { titleKey: 'nav.insights' },
      },
      {
        path: '/android',
        name: 'android',
        component: () => import('../views/AndroidView.vue'),
        meta: { titleKey: 'android.title' },
      },
      {
        path: '/settings',
        name: 'settings',
        component: () => import('../views/SettingsView.vue'),
        meta: { titleKey: 'nav.settings' },
      },
      { path: '/:pathMatch(.*)*', redirect: { name: 'timer' } },
    ],
  });

  // Signing out (or losing the session) while on a private page must leave it, not just hide the menu.
  let watchingSession = false;
  router.beforeEach(async (to) => {
    const auth = useAuthStore();
    if (!watchingSession) {
      watchingSession = true;
      watch(
        () => auth.user,
        (user) => {
          if (!user && !router.currentRoute.value.meta.public) void router.replace({ name: 'sign-in' });
        },
      );
    }
    if (!auth.ready) {
      await new Promise<void>((resolve) => {
        const stop = watch(
          () => auth.ready,
          (ready) => {
            if (ready) {
              stop();
              resolve();
            }
          },
          { immediate: true },
        );
      });
    }
    if (to.meta.public) return auth.user ? { name: 'timer' } : true;
    return auth.user ? true : { name: 'sign-in' };
  });

  router.afterEach(async (to, from) => {
    const t = i18n.global.t;
    document.title = `${t(to.meta.titleKey)} · ${t('app.name')}`;
    // Move focus to the new page heading so screen reader users hear where they landed.
    if (from.name) {
      await nextTick();
      document.getElementById('page-heading')?.focus();
    }
  });

  return router;
}
