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

	const route = useRoute();
	const router = useRouter();
	const auth = useAuthStore();

	watch(
		() => auth.user,
		(user) => {
			if (!user && route.meta.auth) void router.replace({path: '/p/login', query: {next: route.fullPath}});
		}
	);

	watch(
		[outdated, () => route.name],
		([old, name]) => {
			if (old && name !== 'exam') location.reload();
		},
		{immediate: true}
	);
</script>
