import {createRouter, createWebHistory, type RouteLocationNormalized, type RouteRecordRaw} from 'vue-router';

type ScrollPosition = {left: number; top: number};

import {online} from '@/lib/online';
import {useAuthStore} from '@/stores/auth';
import Exam from './views/Exam.vue';
import ExamReport from './views/ExamReport.vue';
import Home from './views/Home.vue';
import Impressum from './views/Impressum.vue';
import Login from './views/Login.vue';
import NotFound from './views/NotFound.vue';
import Question from './views/Question.vue';
import Questions from './views/Questions.vue';
import Settings from './views/Settings.vue';
import State from './views/State.vue';

export const routes: RouteRecordRaw[] = [
	{path: '/', name: 'home', component: Home, meta: {auth: true}},
	{path: '/p/login', name: 'login', component: Login},
	{path: '/p/frage/:id?', name: 'question', component: Question, props: true, meta: {auth: true}},
	{path: '/p/pruefung', name: 'exam', component: Exam, meta: {auth: true}},
	{path: '/p/pruefung/:id', name: 'exam-report', component: ExamReport, props: true, meta: {auth: true}},
	{path: '/p/einstellungen', name: 'settings', component: Settings, meta: {auth: true}},
	{path: '/p/bundesland', name: 'state', component: State, meta: {auth: true, picker: true}},
	{path: '/p/fragen', name: 'questions', component: Questions, meta: {auth: true}},
	{path: '/impressum', name: 'impressum', component: Impressum},
	{path: '/p/legal', redirect: (to) => ({path: '/impressum', hash: to.hash === '#privacy' ? '#datenschutz' : to.hash})},
	{path: '/:pathMatch(.*)*', name: 'not-found', component: NotFound}
];

export async function requireAuth(to: RouteLocationNormalized): Promise<true | {path: string; query: {next: string}}> {
	if (!to.meta.auth) return true;
	const auth = useAuthStore();
	const user = auth.user ?? (await auth.signIn());
	if (!user) return {path: '/p/login', query: {next: to.fullPath}};
	return user.state === null && online.value && !to.meta.picker ? {path: '/p/bundesland', query: {next: to.fullPath}} : true;
}

export function scrollBehavior(to: RouteLocationNormalized, from?: RouteLocationNormalized, saved?: ScrollPosition | null): ScrollPosition | {el: string} | {top: number} | false {
	const target: {el: string} | {top: number} = to.hash ? {el: to.hash} : {top: 0};
	const stay = !to.hash && !!from && from.path === to.path && !from.hash;
	return saved ?? (stay ? false : target);
}

const router = createRouter({history: createWebHistory(), routes, scrollBehavior});
router.beforeEach(requireAuth);

export default router;
