import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  // Auto-imports would rewrite identifiers like `storage` inside shared workspace packages.
  imports: false,
  manifest: ({ browser }) => ({
    name: 'Focus',
    description: 'Blocks distracting websites while your Focus session is running.',
    permissions: ['declarativeNetRequest', 'storage', 'alarms'],
    // Redirecting any blocked site to the extension page needs access to every host.
    host_permissions: ['<all_urls>'],
    web_accessible_resources: [{ resources: ['blocked.html'], matches: ['<all_urls>'] }],
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          // Replace with an ID you own before publishing to addons.mozilla.org.
          id: 'focus@focus-ecosystem.app',
          data_collection_permissions: { required: ['authenticationInfo', 'personallyIdentifyingInfo'] },
        },
      },
    }),
  }),
  vite: () => ({ envDir: '../..', plugins: [tailwindcss()] }),
});
