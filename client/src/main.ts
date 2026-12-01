import './tokens.css';
import './app.css';

import {createApp} from 'vue';
import {createPinia} from 'pinia';

import App from './App.vue';
import router from './router';
import {isDemo} from './lib/demo';
import i18n from './lib/i18n';
import {afterNavigation} from './lib/seo';
import {registerWorker} from './lib/worker';

router.afterEach(afterNavigation);

const app = createApp(App).use(createPinia()).use(router).use(i18n);

await router.isReady().catch(() => undefined);

app.mount('#app');

if (import.meta.env.PROD && !isDemo()) void registerWorker();
