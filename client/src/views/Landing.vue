<template>
	<div class="page">
		<AppHeader />
		<main class="main">
			<h1>{{ t('public.landing.title') }}</h1>
			<p class="lead">{{ t('public.landing.lead', numbers) }}</p>
			<div class="row actions">
				<router-link class="primary start" to="/p/login">{{ t('public.landing.start') }}</router-link>
				<router-link class="ghost all" to="/fragen">{{ t('public.landing.all') }}</router-link>
			</div>
			<section>
				<h2>{{ t('public.landing.how') }}</h2>
				<ul class="how muted">
					<li v-for="step in [1, 2, 3]" :key="step">{{ t(`public.landing.how${step}`, numbers) }}</li>
				</ul>
			</section>
			<section>
				<h2>{{ t('public.landing.states') }}</h2>
				<ul class="states links">
					<li v-for="state in STATES" :key="state.code">
						<router-link class="link" :to="statePath(state.name)">{{ state.name }}</router-link>
					</li>
				</ul>
			</section>
		</main>
	</div>
</template>

<script setup lang="ts">
	import {useI18n} from 'vue-i18n';

	import AppHeader from '@/components/AppHeader.vue';
	import {statePath} from '@/lib/paths';
	import {EXAM, GENERAL_COUNT, STATE_COUNT, STATES} from '#shared/ids';

	const {t} = useI18n();
	const numbers = {total: EXAM.total, minutes: EXAM.minutes, passMark: EXAM.passMark, general: GENERAL_COUNT, state: STATE_COUNT};
</script>
