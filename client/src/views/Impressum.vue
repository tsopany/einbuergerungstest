<template>
	<div class="page">
		<AppHeader />
		<main class="main">
			<h1>{{ t('impressum.title') }}</h1>
			<section id="impressum" class="doc">
				<p>{{ t('impressum.address', COMPANY) }}</p>
				<p class="muted">{{ t('impressum.registry') }}</p>
				<ul class="muted register">
					<li>{{ t('impressum.registryNumber', COMPANY) }}</li>
					<li>{{ t('impressum.taxNumber', COMPANY) }}</li>
				</ul>
				<p class="muted">{{ t('impressum.represented', COMPANY) }}</p>
				<p class="muted">
					{{ t('impressum.email') }}
					<a class="mail" :href="`mailto:${CONTACT_EMAIL}`">{{ CONTACT_EMAIL }}</a>
				</p>
				<p class="muted">{{ t('impressum.source') }}</p>
			</section>
			<section id="datenschutz" class="doc">
				<h2>{{ t('impressum.privacy.title') }}</h2>
				<p>{{ t('impressum.privacy.intro') }}</p>
				<section v-for="section in sections" :key="section" class="section" :data-section="section">
					<h3>{{ t(`impressum.privacy.${section}.title`) }}</h3>
					<p class="muted">
						{{ t(`impressum.privacy.${section}.body`, {name: COMPANY.name}) }}
						<a v-if="section === 'contact'" class="contact" :href="`mailto:${CONTACT_EMAIL}`">{{ CONTACT_EMAIL }}</a>
					</p>
				</section>
			</section>
		</main>
	</div>
</template>

<script setup lang="ts">
	import {useI18n} from 'vue-i18n';

	import AppHeader from '@/components/AppHeader.vue';
	import {COMPANY, CONTACT_EMAIL} from '@/lib/legal';

	const {t} = useI18n();
	const sections = ['who', 'data', 'processors', 'retention', 'rights', 'contact'];
</script>
