<template>
	<router-view />
	<AppFooter v-if="route.matched.length" :class="{lifted: updating}" />
	<button v-if="updating" class="primary update" type="button" @click="applyUpdate">{{ t('app.update') }}</button>
</template>

<script setup lang="ts">
	import {computed, watch} from 'vue';
	import {useI18n} from 'vue-i18n';
	import {useRoute, useRouter} from 'vue-router';

	import AppFooter from '@/components/AppFooter.vue';
	import {applyUpdate, waiting} from '@/lib/worker';
	import {useAuthStore} from '@/stores/auth';

	const {t} = useI18n();
	const route = useRoute();
	const router = useRouter();
	const auth = useAuthStore();
	const updating = computed(() => !!waiting.value && route.name !== 'exam');

	watch(
		() => auth.user,
		(user) => {
			if (!user && route.meta.auth) void router.replace({path: '/p/login', query: {next: route.fullPath}});
		}
	);
</script>
