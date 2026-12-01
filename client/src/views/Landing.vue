<template>
	<div class="page">
		<AppHeader />
		<main class="main">
			<h1>{{ t('public.landing.title') }}</h1>
			<p class="lead">{{ t('public.landing.lead', numbers) }}</p>
			<div class="row actions hero">
				<router-link class="primary start" to="/p/login">{{ t('public.landing.start') }}</router-link>
				<router-link class="ghost all" to="/fragen">{{ t('public.landing.all') }}</router-link>
			</div>
			<form class="state-jump" @submit.prevent="jump">
				<label class="state-select">
					<span>{{ t('public.landing.state') }}</span>
					<select v-model="chosen" class="state-pick">
						<option value="" disabled>{{ t('public.landing.choose') }}</option>
						<option v-for="state in STATES" :key="state.code" :value="statePath(state.name)">{{ state.name }}</option>
					</select>
				</label>
				<button class="ghost show" type="submit" :disabled="!chosen">{{ t('public.landing.show') }}</button>
			</form>
			<section>
				<h2>{{ t('public.landing.how') }}</h2>
				<ol class="how steps">
					<li v-for="step in [1, 2, 3, 4]" :key="step">{{ t(`public.landing.how${step}`, numbers) }}</li>
				</ol>
			</section>
		</main>
	</div>
</template>

<script setup lang="ts">
	import {ref} from 'vue';
	import {useI18n} from 'vue-i18n';
	import {useRouter} from 'vue-router';

	import AppHeader from '@/components/AppHeader.vue';
	import {statePath} from '@/lib/paths';
	import {EXAM, GENERAL_COUNT, STATE_COUNT, STATES} from '#shared/ids';

	const {t} = useI18n();
	const router = useRouter();
	const numbers = {total: EXAM.total, minutes: EXAM.minutes, passMark: EXAM.passMark, general: GENERAL_COUNT, state: STATE_COUNT};

	const chosen = ref('');

	function jump(): void {
		void router.push(chosen.value);
	}
</script>
