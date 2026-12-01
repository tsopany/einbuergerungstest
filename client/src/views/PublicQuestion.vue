<template>
	<div class="page">
		<AppHeader />
		<main class="main">
			<nav class="crumbs mono muted" :aria-label="t('public.crumbs')">
				<router-link class="link" to="/">{{ t('public.start') }}</router-link>
				<span aria-hidden="true">›</span>
				<router-link class="link" :to="parent.path">{{ parent.name }}</router-link>
			</nav>
			<p class="mono muted header">{{ t('public.question.title', {id: question.id}) }}</p>
			<template v-if="!pictures">
				<img
					v-for="file in question.images"
					:key="file"
					class="question-image"
					:src="imageUrl(file)"
					:width="imageSize(file).width"
					:height="imageSize(file).height"
					:alt="t('public.question.image', {id: question.id})" />
			</template>
			<h1 class="question-text">{{ question.text }}</h1>
			<ul class="options" :class="{pictures}">
				<li v-for="(option, index) in question.options" :key="index" class="option" :class="{right: index === question.correct}">
					<img
						v-if="pictures"
						:src="imageUrl(question.images[index])"
						:width="imageSize(question.images[index]).width"
						:height="imageSize(question.images[index]).height"
						alt=""
						loading="lazy" />
					{{ option }}
				</li>
			</ul>
			<p v-if="question.credit" class="credit">{{ question.credit }}</p>
			<p class="answer">{{ t('public.question.answer', {answer: question.options[question.correct]}) }}</p>
			<div class="row practice-row">
				<router-link class="primary practice" :to="`/p/frage/${question.id}`">{{ t('public.question.practice') }}</router-link>
			</div>
			<nav class="row neighbours" :aria-label="t('public.question.nav')">
				<router-link v-if="previous" class="ghost prev" :to="questionPath(previous)">{{ t('public.question.prev') }}</router-link>
				<router-link v-if="following" class="ghost next" :to="questionPath(following)">{{ t('public.question.next') }}</router-link>
			</nav>
		</main>
	</div>
</template>

<script setup lang="ts">
	import {computed} from 'vue';
	import {useI18n} from 'vue-i18n';

	import AppHeader from '@/components/AppHeader.vue';
	import {questionPath, statePath} from '@/lib/paths';
	import {imageSize, imageUrl, isPictureOptions, questions} from '@/lib/questions';
	import {questionBySlug} from '@/lib/slug';
	import {STATES, stateOf} from '#shared/ids';

	const props = defineProps<{slug: string}>();
	const {t} = useI18n();
	const question = computed(() => questionBySlug.get(props.slug)!);
	const pictures = computed(() => isPictureOptions(question.value));
	const group = computed(() => questions.filter((other) => stateOf(other.id) === stateOf(question.value.id)));
	const position = computed(() => group.value.indexOf(question.value));
	const previous = computed(() => group.value[position.value - 1]);
	const following = computed(() => group.value[position.value + 1]);
	const parent = computed(() => {
		const state = STATES.find((entry) => entry.code === stateOf(question.value.id));
		return state ? {name: state.name, path: statePath(state.name)} : {name: t('public.allQuestions'), path: '/fragen'};
	});
</script>
