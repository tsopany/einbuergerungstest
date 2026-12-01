<template>
	<Home v-if="auth.user" />
	<Landing v-else />
</template>

<script setup lang="ts">
	import Home from '@/views/Home.vue';
	import Landing from '@/views/Landing.vue';
	import {useAuthStore} from '@/stores/auth';

	const auth = useAuthStore();
</script>
