import { createApp, watch } from 'vue';
import { createPinia } from 'pinia';
import { createAppI18n } from '@focus/i18n';
import { usePreferencesStore } from '@focus/ui';
import App from './App.vue';
import { createAppRouter } from './router';
import './style.css';

const app = createApp(App);
app.use(createPinia());

const preferences = usePreferencesStore();
const i18n = createAppI18n(preferences.prefs.locale);
watch(
  () => preferences.prefs.locale,
  (locale) => {
    i18n.global.locale.value = locale;
  },
);

app.use(i18n);
app.use(createAppRouter(i18n));
app.mount('#app');
