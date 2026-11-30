<template>
	<div class="page">
		<AppHeader />
		<main class="main wide">
			<h1>{{ t('questions.title') }}</h1>
			<input v-model="search" class="search" type="search" :placeholder="t('questions.search')" :aria-label="t('questions.search')" />
			<p class="muted count mono" role="status">{{ t('questions.count', {shown: shown.length, total: ids.length}) }}</p>
			<p v-if="!shown.length" class="muted none">{{ t('questions.none') }}</p>
			<table v-else class="question-list">
				<thead>
					<tr>
						<th>{{ t('questions.id') }}</th>
						<th>{{ t('questions.question') }}</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="question in shown" :key="question.id">
						<td class="mono id">{{ question.id }}</td>
						<td>
							<router-link class="link text" :to="`/p/frage/${question.id}`">{{ question.text }}</router-link>
						</td>
					</tr>
				</tbody>
			</table>
		</main>
	</div>
</template>

<script setup lang="ts">
	import {computed, ref} from 'vue';
	import {useI18n} from 'vue-i18n';

	import AppHeader from '@/components/AppHeader.vue';
	import {questionById} from '@/lib/questions';
	import {useAuthStore} from '@/stores/auth';
	import {DEFAULT_STATE, questionIds} from '#shared/ids';

	const {t} = useI18n();
	const search = ref('');
	const auth = useAuthStore();
	const ids = questionIds(auth.user?.state ?? DEFAULT_STATE);

	const fold = (text: string): string =>
		text.normalize('NFC').toLowerCase().replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss').normalize('NFD').replace(/\p{M}/gu, '');

	const catalogue = ids.map((id) => {
		const question = questionById.get(id)!;
		return {question, haystack: fold([question.id, question.text, ...question.options].join(' '))};
	});

	const shown = computed(() => {
		const words = fold(search.value).split(/\s+/).filter(Boolean);
		return catalogue.filter(({haystack}) => words.every((word) => haystack.includes(word))).map(({question}) => question);
	});
</script>
