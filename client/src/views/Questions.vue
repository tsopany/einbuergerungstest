<template>
	<div class="page">
		<AppHeader />
		<main class="main wide">
			<h1>{{ t('questions.title') }}</h1>
			<input class="search" type="search" :value="search" :placeholder="t('questions.search')" :aria-label="t('questions.search')" @input="onSearch" />
			<p v-if="loadFailed" class="err load-failed" role="alert">{{ t('home.loadFailed') }}</p>
			<p class="muted count mono" role="status">
				{{ t('questions.count', {shown: shown.length, total: ids.length}) }}{{ pages > 1 ? ` · ${t('questions.page', {page: current, pages})}` : '' }}
			</p>
			<template v-for="part in parts" :key="part.key">
				<h2 :ref="heading(part.key)" class="part" tabindex="-1">{{ part.title }}</h2>
				<label v-if="part.key === 'state'" class="state-select">
					<span>{{ t('questions.showFor') }}</span>
					<select v-model="state">
						<option v-for="entry in STATES" :key="entry.code" :value="entry.code">{{ entry.name }}</option>
					</select>
				</label>
				<p v-if="!part.rows.length" class="muted none">{{ t('questions.none') }}</p>
				<table v-else class="question-list">
					<thead>
						<tr>
							<th>{{ t('questions.id') }}</th>
							<th>{{ t('questions.question') }}</th>
							<th class="progress-cell">{{ t('questions.stats') }}</th>
						</tr>
					</thead>
					<tbody>
						<template v-for="{question, stats, hidden} in part.rows" :key="question.id">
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
				<nav v-if="part.key === 'general' && pages > 1" class="pager" :aria-label="t('questions.pager')">
					<button class="ghost prev" type="button" :disabled="current === 1" @click="go(current - 1)">{{ t('questions.prev') }}</button>
					<span class="page-info mono muted" aria-hidden="true">{{ t('questions.page', {page: current, pages}) }}</span>
					<button class="ghost next" type="button" :disabled="current === pages" @click="go(current + 1)">{{ t('questions.next') }}</button>
				</nav>
			</template>
		</main>
	</div>
</template>

<script setup lang="ts">
	import {computed, nextTick, onMounted, ref, watch} from 'vue';
	import {useI18n} from 'vue-i18n';
	import {useRoute, useRouter} from 'vue-router';

	import AppHeader from '@/components/AppHeader.vue';
	import Highlight from '@/components/Highlight.vue';
	import {imageUrl, isPictureOptions, questionById} from '@/lib/questions';
	import {fold, hiddenHit, queryWords} from '@/lib/search';
	import {useAuthStore} from '@/stores/auth';
	import {useProgressStore} from '@/stores/progress';
	import {DEFAULT_STATE, idNumber, isStateCode, questionIds, STATES, type StateCode} from '#shared/ids';
	import type {Question} from '#shared/question';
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
	const PAGE_SIZE = 20;

	function read() {
		const chosen = isStateCode(asked('s')) ? (asked('s') as StateCode) : own;
		return {
			search: asked('q'),
			state: chosen,
			page: Math.max(1, Number.parseInt(asked('p'), 10) || 1),
			open: questionIds(chosen).includes(asked('o')) ? asked('o') : null
		};
	}

	const start = read();
	const search = ref(start.search);
	const state = ref<StateCode>(start.state);
	const page = ref(start.page);
	const open = ref<string | null>(start.open);
	const ids = computed(() => questionIds(state.value));
	const toggle = (id: string): void => {
		open.value = open.value === id ? null : id;
	};

	watch(
		state,
		() => {
			if (open.value && !ids.value.includes(open.value)) open.value = null;
		},
		{flush: 'sync'}
	);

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
			return {
				question,
				general: idNumber(id)?.part === 'general',
				haystack: fold([question.id, question.text, ...(isPictureOptions(question) ? [] : question.options)].join(' ')).text
			};
		})
	);

	const matching = computed(() => catalogue.value.filter(({haystack}) => words.value.every((word) => haystack.includes(word))));
	const shown = computed(() => matching.value.map(({question}) => question));
	const generalShown = computed(() => matching.value.filter(({general}) => general).map(({question}) => question));
	const stateShown = computed(() => matching.value.filter(({general}) => !general).map(({question}) => question));

	const pages = computed(() => Math.max(1, Math.ceil(generalShown.value.length / PAGE_SIZE)));
	const current = computed(() => Math.min(page.value, pages.value));

	function showOpen(): void {
		if (!open.value) return;
		const at = generalShown.value.findIndex((question) => question.id === open.value);
		if (at >= 0) page.value = Math.floor(at / PAGE_SIZE) + 1;
		else if (!stateShown.value.some((question) => question.id === open.value)) open.value = null;
	}

	if (!asked('p')) showOpen();

	function onSearch(event: Event): void {
		search.value = (event.target as HTMLInputElement).value;
		page.value = 1;
		showOpen();
	}

	const generalHeading = ref<HTMLElement | null>(null);
	const heading = (key: string) => (element: unknown) => {
		if (key === 'general') generalHeading.value = element as HTMLElement | null;
	};

	async function go(target: number): Promise<void> {
		if (generalShown.value.some((question) => question.id === open.value)) open.value = null;
		page.value = target;
		await nextTick();
		generalHeading.value?.focus();
	}

	const wanted = (): Record<string, string> => {
		const query: Record<string, string> = {};
		if (search.value) query.q = search.value;
		if (state.value !== own) query.s = state.value;
		if (open.value) query.o = open.value;
		if (current.value > 1) query.p = String(current.value);
		return query;
	};

	watch(
		() => route.query,
		(query) => {
			if (!here() || JSON.stringify(query) === JSON.stringify(wanted())) return;
			const next = read();
			search.value = next.search;
			state.value = next.state;
			page.value = next.page;
			open.value = next.open;
			if (!asked('p')) showOpen();
		}
	);

	watch([search, state, open, page], () => {
		if (here()) void router.replace({query: wanted()});
	});

	const toRows = (questions: Question[]) =>
		questions.map((question) => ({
			question,
			stats: progress.states.get(question.id),
			hidden: hiddenHit(question.id, question.text, isPictureOptions(question) ? [] : question.options, words.value)
		}));

	const parts = computed(() => [
		{key: 'general', title: t('questions.general'), rows: toRows(generalShown.value.slice((current.value - 1) * PAGE_SIZE, current.value * PAGE_SIZE))},
		{key: 'state', title: STATES.find((entry) => entry.code === state.value)?.name, rows: toRows(stateShown.value)}
	]);
</script>
