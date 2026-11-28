<template>
	<router-view />
	<button v-if="waiting && route.name !== 'exam'" class="primary update" type="button" @click="applyUpdate">{{ t('app.update') }}</button>
</template>

<script setup lang="ts">
	import {watch} from 'vue';
	import {useI18n} from 'vue-i18n';
	import {useRoute, useRouter} from 'vue-router';

	import {applyUpdate, waiting} from '@/lib/worker';
	import {useAuthStore} from '@/stores/auth';

	const {t} = useI18n();
	const route = useRoute();
	const router = useRouter();
	const auth = useAuthStore();

	watch(
		() => auth.user,
		(user) => {
			if (!user && route.meta.auth) void router.replace({path: '/p/login', query: {next: route.fullPath}});
		}
	);
</script>
