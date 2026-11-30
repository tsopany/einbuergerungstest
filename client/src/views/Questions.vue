<template>
	<div class="page">
		<AppHeader />
		<main class="main wide">
			<h1>{{ t('questions.title') }}</h1>
			<label class="state-select">
				<span>{{ t('questions.showFor') }}</span>
				<select v-model="state">
					<option v-for="entry in STATES" :key="entry.code" :value="entry.code">{{ entry.name }}</option>
				</select>
			</label>
			<input v-model="search" class="search" type="search" :placeholder="t('questions.search')" :aria-label="t('questions.search')" />
			<p v-if="loadFailed" class="err load-failed" role="alert">{{ t('home.loadFailed') }}</p>
			<p class="muted count mono" role="status">{{ t('questions.count', {shown: shown.length, total: ids.length}) }}</p>
			<p v-if="!shown.length" class="muted none">{{ t('questions.none') }}</p>
			<table v-else class="question-list">
				<thead>
					<tr>
						<th>{{ t('questions.id') }}</th>
						<th>{{ t('questions.question') }}</th>
						<th class="progress-cell">{{ t('questions.stats') }}</th>
					</tr>
				</thead>
				<tbody>
					<template v-for="{question, stats} in rows" :key="question.id">
						<tr class="item" :class="{open: open === question.id}">
							<td class="mono id">{{ question.id }}</td>
							<td>
								<button
									class="link text"
									type="button"
									:aria-expanded="open === question.id"
									:aria-controls="open === question.id ? `detail-${question.id}` : undefined"
									@click="toggle(question.id)">
									{{ question.text }}
								</button>
							</td>
							<td class="progress-cell mono">
								<template v-if="stats">
									<span class="rate">{{ stats.correctCount }}/{{ stats.attempts }}</span>
									<span class="status" :class="isMastered(stats) ? 'mastered' : 'in-progress'">{{
										t(isMastered(stats) ? 'home.mastered' : 'home.inProgress')
									}}</span>
								</template>
								<span v-else class="muted unseen">–</span>
							</td>
						</tr>
						<tr v-if="open === question.id" :id="`detail-${question.id}`" class="detail">
							<td></td>
							<td colspan="2">
								<template v-if="!isPictureOptions(question)">
									<img v-for="file in question.images" :key="file" class="question-image" :src="imageUrl(file)" alt="" />
								</template>
								<ol class="answers" :class="{pictures: isPictureOptions(question)}">
									<li v-for="(option, index) in question.options" :key="index">
										<img
											v-if="isPictureOptions(question)"
											class="question-image"
											:src="imageUrl(question.images[index])"
											:alt="t('question.picture', {n: index + 1})" />
										<span v-else>{{ option }}</span>
									</li>
								</ol>
								<router-link class="primary answer" :to="`/p/frage/${question.id}`">{{ t('questions.answer') }}</router-link>
							</td>
						</tr>
					</template>
				</tbody>
			</table>
		</main>
	</div>
</template>

<script setup lang="ts">
	import {computed, onMounted, ref} from 'vue';
	import {useI18n} from 'vue-i18n';

	import AppHeader from '@/components/AppHeader.vue';
	import {imageUrl, isPictureOptions, questionById} from '@/lib/questions';
	import {useAuthStore} from '@/stores/auth';
	import {useProgressStore} from '@/stores/progress';
	import {DEFAULT_STATE, questionIds, STATES, type StateCode} from '#shared/ids';
	import {isMastered} from '#shared/state';

	const {t} = useI18n();
	const search = ref('');
	const auth = useAuthStore();
	const progress = useProgressStore();
	const state = ref<StateCode>(auth.user?.state ?? DEFAULT_STATE);
	const ids = computed(() => questionIds(state.value));
	const open = ref<string | null>(null);
	const toggle = (id: string): void => {
		open.value = open.value === id ? null : id;
	};

	const loadFailed = ref(false);

	onMounted(() =>
		progress.load().catch(() => {
			loadFailed.value = true;
		})
	);

	const fold = (text: string): string =>
		text.normalize('NFC').toLowerCase().replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss').normalize('NFD').replace(/\p{M}/gu, '');

	const catalogue = computed(() =>
		ids.value.map((id) => {
			const question = questionById.get(id)!;
			return {question, haystack: fold([question.id, question.text, ...question.options].join(' '))};
		})
	);

	const shown = computed(() => {
		const words = fold(search.value).split(/\s+/).filter(Boolean);
		return catalogue.value.filter(({haystack}) => words.every((word) => haystack.includes(word))).map(({question}) => question);
	});

	const rows = computed(() => shown.value.map((question) => ({question, stats: progress.states.get(question.id)})));
</script>
