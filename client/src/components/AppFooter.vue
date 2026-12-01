<template>
	<footer class="app-footer mono">
		<div class="footer-links">
			<router-link class="link" to="/impressum#impressum">{{ t('nav.impressum') }}</router-link>
			<router-link class="link" to="/impressum#datenschutz">{{ t('impressum.privacy.title') }}</router-link>
			<router-link class="link" to="/fragen">{{ t('public.allQuestions') }}</router-link>
		</div>
	</footer>
</template>

<script setup lang="ts">
	import {useI18n} from 'vue-i18n';

	const {t} = useI18n();
</script>
