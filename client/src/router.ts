import {createMemoryHistory, createRouter, createWebHistory, type RouteLocationNormalized, type RouteRecordRaw} from 'vue-router';

type ScrollPosition = {left: number; top: number};

import {online} from '@/lib/online';
import {LIST_PAGES} from '@/lib/paths';
import {questionBySlug, stateBySlug} from '@/lib/slug';
import {useAuthStore} from '@/stores/auth';
import Catalogue from './views/Catalogue.vue';
import Exam from './views/Exam.vue';
import ExamReport from './views/ExamReport.vue';
import Impressum from './views/Impressum.vue';
import Login from './views/Login.vue';
import NotFound from './views/NotFound.vue';
import PublicQuestion from './views/PublicQuestion.vue';
import PublicState from './views/PublicState.vue';
import Question from './views/Question.vue';
import Questions from './views/Questions.vue';
import Settings from './views/Settings.vue';
import Start from './views/Start.vue';
import State from './views/State.vue';

const notFound = (to: RouteLocationNormalized) => ({name: 'not-found', params: {pathMatch: to.path.slice(1).split('/')}, query: to.query, hash: to.hash});

const known = (slugs: ReadonlyMap<string, unknown>) => (to: RouteLocationNormalized) => slugs.has(String(to.params.slug)) || notFound(to);

const inRange = (to: RouteLocationNormalized) => Number(to.params.page) <= LIST_PAGES || notFound(to);

export const routes: RouteRecordRaw[] = [
	{path: '/', name: 'home', component: Start, meta: {optional: true}},
	{path: '/p/login', name: 'login', component: Login},
	{path: '/p/frage/:id?', name: 'question', component: Question, props: true, meta: {auth: true}},
	{path: '/p/pruefung', name: 'exam', component: Exam, meta: {auth: true}},
	{path: '/p/pruefung/:id', name: 'exam-report', component: ExamReport, props: true, meta: {auth: true}},
	{path: '/p/einstellungen', name: 'settings', component: Settings, meta: {auth: true}},
	{path: '/p/bundesland', name: 'state', component: State, meta: {auth: true, picker: true}},
	{path: '/p/fragen', name: 'questions', component: Questions, meta: {auth: true}},
	{path: '/fragen', name: 'catalogue', component: Catalogue},
	{path: '/fragen/seite/:page([2-9]|[1-9]\\d+)', name: 'catalogue-page', component: Catalogue, props: true, beforeEnter: inRange},
	{path: '/fragen/:slug', name: 'public-question', component: PublicQuestion, props: true, beforeEnter: known(questionBySlug)},
	{path: '/bundesland/:slug', name: 'public-state', component: PublicState, props: true, beforeEnter: known(stateBySlug)},
	{path: '/impressum', name: 'impressum', component: Impressum},
	{path: '/p/legal', redirect: (to) => ({path: '/impressum', hash: to.hash === '#privacy' ? '#datenschutz' : to.hash})},
	{path: '/:pathMatch(.*)*', name: 'not-found', component: NotFound}
];

export async function requireAuth(to: RouteLocationNormalized): Promise<true | {path: string; query: {next: string}}> {
	if (!to.meta.auth && !to.meta.optional) return true;
	const auth = useAuthStore();
	const user = auth.user ?? (await auth.signIn().catch((error: unknown) => (to.meta.optional ? null : Promise.reject(error))));
	if (!user) return to.meta.optional ? true : {path: '/p/login', query: {next: to.fullPath}};
	return user.state === null && online.value && !to.meta.picker ? {path: '/p/bundesland', query: {next: to.fullPath}} : true;
}

export function scrollBehavior(to: RouteLocationNormalized, from?: RouteLocationNormalized, saved?: ScrollPosition | null): ScrollPosition | {el: string} | {top: number} | false {
	const target: {el: string} | {top: number} = to.hash ? {el: to.hash} : {top: 0};
	const stay = !to.hash && !!from && from.path === to.path && !from.hash;
	return saved ?? (stay ? false : target);
}

const router = createRouter({history: typeof window === 'undefined' ? createMemoryHistory() : createWebHistory(), routes, scrollBehavior});
router.beforeEach(requireAuth);

export default router;
