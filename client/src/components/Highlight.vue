<template>
	<template v-for="(piece, index) in pieces" :key="index"
		><mark v-if="piece.mark">{{ piece.text }}</mark
		><template v-else>{{ piece.text }}</template></template
	>
</template>

<script setup lang="ts">
	import {computed} from 'vue';

	import {highlight} from '@/lib/search';

	const props = defineProps<{text: string; words: readonly string[]}>();
	const pieces = computed(() => highlight(props.text, props.words));
</script>
