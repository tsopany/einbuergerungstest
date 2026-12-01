<template>
	<div class="page">
		<AppHeader />
		<main class="main wide">
			<nav class="crumbs mono muted" :aria-label="t('public.crumbs')">
				<router-link class="link" to="/">{{ t('public.start') }}</router-link>
				<span aria-hidden="true">›</span>
				<span aria-current="page">{{ name }}</span>
			</nav>
			<h1>{{ t('public.state.title', {name}) }}</h1>
			<p class="lead muted">{{ t('public.state.lead', {count: STATE_COUNT, name: forState(name ?? ''), exam: EXAM.state, general: EXAM.general}) }}</p>
			<div class="row cta">
				<router-link class="primary start" to="/p/login">{{ t('public.landing.start') }}</router-link>
			</div>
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
			<div class="row cta">
				<router-link class="primary start end" to="/p/login">{{ t('public.landing.start') }}</router-link>
			</div>
		</main>
	</div>
</template>

<script setup lang="ts">
	import {computed} from 'vue';
	import {useI18n} from 'vue-i18n';

	import AppHeader from '@/components/AppHeader.vue';
	import {questionPath} from '@/lib/paths';
	import {forState, questions} from '@/lib/questions';
	import {stateBySlug} from '@/lib/slug';
	import {EXAM, STATE_COUNT, STATES, stateOf} from '#shared/ids';

	const props = defineProps<{slug: string}>();
	const {t} = useI18n();
	const code = computed(() => stateBySlug.get(props.slug));
	const name = computed(() => STATES.find((state) => state.code === code.value)?.name);
	const rows = computed(() => questions.filter((question) => stateOf(question.id) === code.value));
</script>
