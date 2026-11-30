<template>
	<div class="page">
		<AppHeader />
		<main class="main state">
			<h1>{{ t('state.title') }}</h1>
			<p class="muted">{{ t('state.lead') }}</p>
			<p v-if="failed" class="err" role="alert">{{ t('settings.failed') }}</p>
			<p v-if="!online" class="muted offline-note">{{ t('state.onlineOnly') }}</p>
			<ul class="states">
				<li v-for="state in STATES" :key="state.code">
					<button class="ghost choice" :class="state.code" type="button" :disabled="!online || busy" @click="choose(state.code)">{{ state.name }}</button>
				</li>
			</ul>
		</main>
	</div>
</template>

<script setup lang="ts">
	import {ref} from 'vue';
	import {useI18n} from 'vue-i18n';
	import {useRoute, useRouter} from 'vue-router';

	import AppHeader from '@/components/AppHeader.vue';
	import {online} from '@/lib/online';
	import {useAuthStore} from '@/stores/auth';
	import {STATES, type StateCode} from '#shared/ids';

	const {t} = useI18n();
	const route = useRoute();
	const router = useRouter();
	const auth = useAuthStore();

	const failed = ref(false);
	const busy = ref(false);

	async function choose(code: StateCode): Promise<void> {
		failed.value = false;
		busy.value = true;
		try {
			await auth.setState(code);
			const next = route.query.next;
			await router.replace(typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/');
		} catch {
			failed.value = true;
		} finally {
			busy.value = false;
		}
	}
</script>
