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
					<template v-for="{question, stats, hidden} in rows" :key="question.id">
						<tr class="item" :class="{open: open === question.id}">
							<td class="mono id"><Highlight :text="question.id" :words="words" /></td>
							<td>
								<button
									class="link text"
									type="button"
									:aria-expanded="open === question.id"
									:aria-controls="open === question.id ? `detail-${question.id}` : undefined"
									@click="toggle(question.id)">
									<Highlight :text="question.text" :words="words" />
								</button>
								<span v-if="hidden" class="hidden-hit muted mono">{{ t('questions.answerHit') }}</span>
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
										<span v-else><Highlight :text="option" :words="words" /></span>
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
	import {computed, onMounted, ref, watch} from 'vue';
	import {useI18n} from 'vue-i18n';
	import {useRoute, useRouter} from 'vue-router';

	import AppHeader from '@/components/AppHeader.vue';
	import Highlight from '@/components/Highlight.vue';
	import {imageUrl, isPictureOptions, questionById} from '@/lib/questions';
	import {fold, hiddenHit, queryWords} from '@/lib/search';
	import {useAuthStore} from '@/stores/auth';
	import {useProgressStore} from '@/stores/progress';
	import {DEFAULT_STATE, isStateCode, questionIds, STATES, type StateCode} from '#shared/ids';
	import {isMastered} from '#shared/state';

	const {t} = useI18n();
	const route = useRoute();
	const router = useRouter();
	const auth = useAuthStore();
	const progress = useProgressStore();
	const own = auth.user?.state ?? DEFAULT_STATE;
	const listPath = route.path;
	const here = (): boolean => route.path === listPath;
	const asked = (name: string): string => (typeof route.query[name] === 'string' ? (route.query[name] as string) : '');
	const search = ref(asked('q'));
	const state = ref<StateCode>(isStateCode(asked('s')) ? (asked('s') as StateCode) : own);
	const ids = computed(() => questionIds(state.value));
	const open = ref<string | null>(ids.value.includes(asked('o')) ? asked('o') : null);
	const toggle = (id: string): void => {
		open.value = open.value === id ? null : id;
	};

	watch(
		state,
		() => {
			open.value = null;
		},
		{flush: 'sync'}
	);

	watch(
		() => route.query,
		() => {
			if (!here()) return;
			search.value = asked('q');
			state.value = isStateCode(asked('s')) ? (asked('s') as StateCode) : own;
			open.value = ids.value.includes(asked('o')) ? asked('o') : null;
		}
	);

	watch([search, state, open], () => {
		if (!here()) return;
		const query: Record<string, string> = {};
		if (search.value) query.q = search.value;
		if (state.value !== own) query.s = state.value;
		if (open.value) query.o = open.value;
		void router.replace({query});
	});

	const loadFailed = ref(false);

	onMounted(() =>
		progress.load().catch(() => {
			loadFailed.value = true;
		})
	);

	const words = computed(() => queryWords(search.value));

	const catalogue = computed(() =>
		ids.value.map((id) => {
			const question = questionById.get(id)!;
			return {question, haystack: fold([question.id, question.text, ...(isPictureOptions(question) ? [] : question.options)].join(' ')).text};
		})
	);

	const shown = computed(() => catalogue.value.filter(({haystack}) => words.value.every((word) => haystack.includes(word))).map(({question}) => question));

	const rows = computed(() =>
		shown.value.map((question) => ({
			question,
			stats: progress.states.get(question.id),
			hidden: hiddenHit(question.id, question.text, isPictureOptions(question) ? [] : question.options, words.value)
		}))
	);
</script>
