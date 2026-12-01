<template>
	<router-view />
	<AppFooter v-if="route.matched.length" />
</template>

<script setup lang="ts">
	import {watch} from 'vue';
	import {useRoute, useRouter} from 'vue-router';

	import AppFooter from '@/components/AppFooter.vue';
	import {outdated} from '@/lib/worker';
	import {useAuthStore} from '@/stores/auth';
	import {useProgressStore} from '@/stores/progress';

	const route = useRoute();
	const router = useRouter();
	const auth = useAuthStore();
	const progress = useProgressStore();

	watch(
		() => auth.user,
		(user) => {
			if (!user && route.meta.auth) void router.replace({path: '/p/login', query: {next: route.fullPath}});
		}
	);

	watch(
		[outdated, () => route.name, () => progress.syncing],
		([old, name, busy]) => {
			if (old && name !== 'exam' && !busy) location.reload();
		},
		{immediate: true}
	);
</script>
