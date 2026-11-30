import {computed, ref, watch} from 'vue';

export function useImagesReady(expected: () => number, question: () => unknown) {
	const settled = ref(0);
	watch(question, () => {
		settled.value = 0;
	});
	return {
		ready: computed(() => settled.value >= expected()),
		onImage: () => {
			settled.value += 1;
		}
	};
}
