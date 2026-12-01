<template>
	<header ref="bar" class="app-bar">
		<div class="bar-row">
			<router-link class="brand mono" to="/" @click="menuOpen = false">{{ t('app.name') }}</router-link>
			<span v-if="!online" class="badge offline mono">{{ t('app.offline') }}</span>
			<nav id="main-nav" class="mono" :class="{open: menuOpen}" :aria-label="t('nav.label')" @click="menuOpen = false">
				<span v-if="auth.user && !demo" class="who mono">{{ auth.user.name || auth.user.email }}</span>
				<template v-if="auth.user">
					<router-link class="link questions" to="/p/fragen">{{ t('nav.questions') }}</router-link>
					<router-link class="link settings" to="/p/einstellungen">{{ t('nav.settings') }}</router-link>
					<button class="link signout" type="button" @click="signOut">{{ t('nav.signOut') }}</button>
				</template>
				<template v-else>
					<router-link class="link catalogue" to="/fragen">{{ t('public.allQuestions') }}</router-link>
					<router-link class="primary signin" to="/p/login">{{ t('nav.signIn') }}</router-link>
				</template>
			</nav>
			<div class="tools">
				<button class="tool theme" type="button" :aria-label="t('nav.theme')" :title="t('nav.theme')" @click="toggleTheme">
					<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
						<template v-if="theme === 'dark'">
							<circle cx="12" cy="12" r="4" />
							<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
						</template>
						<path v-else d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
					</svg>
				</button>
				<button
					ref="toggle"
					class="tool menu-toggle"
					type="button"
					:aria-label="t('nav.menu')"
					:aria-expanded="menuOpen"
					aria-controls="main-nav"
					@click="menuOpen = !menuOpen">
					<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
						<path v-if="menuOpen" d="M5 5l14 14M19 5L5 19" />
						<path v-else d="M4 7h16M4 12h16M4 17h16" />
					</svg>
				</button>
			</div>
		</div>
		<div v-if="menuOpen" class="menu-scrim" aria-hidden="true" @click="menuOpen = false"></div>
		<p v-if="demo" class="demo-banner mono">{{ t('app.demo') }}</p>
	</header>
</template>

<script setup lang="ts">
	import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
	import {useI18n} from 'vue-i18n';
	import {useRoute, useRouter} from 'vue-router';

	import {isDemo} from '@/lib/demo';
	import {online} from '@/lib/online';
	import {theme, toggleTheme} from '@/lib/theme';
	import {useAuthStore} from '@/stores/auth';

	const {t} = useI18n();
	const demo = isDemo();
	const auth = useAuthStore();
	const router = useRouter();
	// Pages mounted without a router (specs) have no route to watch.
	const route = useRoute() as ReturnType<typeof useRoute> | undefined;
	const menuOpen = ref(false);
	const bar = ref<HTMLElement | null>(null);
	const toggle = ref<HTMLElement | null>(null);

	const dismiss = (event: Event): void => {
		if (!menuOpen.value) return;
		const escape = event instanceof KeyboardEvent && event.key === 'Escape';
		if (!escape && (event instanceof KeyboardEvent || bar.value?.contains(event.target as Node))) return;
		menuOpen.value = false;
		if (escape) toggle.value?.focus();
	};

	watch(
		() => route?.fullPath,
		() => (menuOpen.value = false)
	);

	onMounted(() => {
		document.addEventListener('keydown', dismiss);
		document.addEventListener('pointerdown', dismiss);
	});

	onBeforeUnmount(() => {
		document.removeEventListener('keydown', dismiss);
		document.removeEventListener('pointerdown', dismiss);
	});

	async function signOut(): Promise<void> {
		await auth.signOut();
		await router.push('/p/login');
	}
</script>
