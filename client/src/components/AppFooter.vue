<template>
	<footer class="app-footer mono">
		<nav class="footer-states" aria-labelledby="footer-states-title">
			<p id="footer-states-title" class="footer-title">{{ t('public.states') }}</p>
			<p class="footer-list">
				<template v-for="(state, index) in STATES" :key="state.code">
					<router-link class="link state-link" :to="statePath(state.name)">{{ state.name }}</router-link>
					<span v-if="index < STATES.length - 1" class="sep" aria-hidden="true"> · </span>
				</template>
			</p>
		</nav>
		<div class="footer-links">
			<router-link class="link" to="/impressum#impressum">{{ t('nav.impressum') }}</router-link>
			<router-link class="link" to="/impressum#datenschutz">{{ t('impressum.privacy.title') }}</router-link>
			<router-link class="link" to="/fragen">{{ t('public.allQuestions') }}</router-link>
		</div>
	</footer>
</template>

<script setup lang="ts">
	import {useI18n} from 'vue-i18n';

	import {statePath} from '@/lib/paths';
	import {STATES} from '#shared/ids';

	const {t} = useI18n();
</script>
