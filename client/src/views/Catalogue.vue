<template>
	<div class="page">
		<AppHeader />
		<main class="main wide">
			<h1>{{ t('public.catalogue.title', {count: GENERAL_COUNT}) }}</h1>
			<p class="muted">{{ t('public.catalogue.lead') }}</p>
			<p class="page-info mono muted">{{ t('questions.page', {page: current, pages: LIST_PAGES}) }}</p>
			<table class="question-list public">
				<thead>
					<tr>
						<th>{{ t('questions.id') }}</th>
						<th>{{ t('questions.question') }}</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="question in rows" :key="question.id" class="item">
						<td class="mono id">{{ question.id }}</td>
						<td>
							<router-link class="link text" :to="questionPath(question)">{{ question.text }}</router-link>
						</td>
					</tr>
				</tbody>
			</table>
			<nav class="pager compact" :aria-label="t('public.catalogue.pager')">
				<router-link v-if="current > 1" class="ghost prev" :to="listPath(current - 1)">‹ {{ t('questions.prev') }}</router-link>
				<span v-else class="ghost prev off" aria-hidden="true">‹ {{ t('questions.prev') }}</span>
				<span class="mono">{{ t('questions.page', {page: current, pages: LIST_PAGES}) }}</span>
				<router-link v-if="current < LIST_PAGES" class="ghost next" :to="listPath(current + 1)">{{ t('questions.next') }} ›</router-link>
				<span v-else class="ghost next off" aria-hidden="true">{{ t('questions.next') }} ›</span>
			</nav>
			<nav class="pager pages" :aria-label="t('public.catalogue.pager')">
				<router-link v-for="n in LIST_PAGES" :key="n" class="link page-link" :to="listPath(n)" :aria-current="n === current ? 'page' : undefined">{{ n }}</router-link>
			</nav>
		</main>
	</div>
</template>

<script setup lang="ts">
	import {computed} from 'vue';
	import {useI18n} from 'vue-i18n';

	import AppHeader from '@/components/AppHeader.vue';
	import {LIST_PAGES, listPath, questionPath} from '@/lib/paths';
	import {PAGE_SIZE, questions} from '@/lib/questions';
	import {GENERAL_COUNT} from '#shared/ids';

	const props = defineProps<{page?: string}>();
	const {t} = useI18n();
	const general = questions.filter((question) => question.part === 'general');
	const current = computed(() => Number(props.page ?? 1));
	const rows = computed(() => general.slice((current.value - 1) * PAGE_SIZE, current.value * PAGE_SIZE));
</script>
