import type { RouteRecordRaw } from 'vue-router'

// 所有页面均通过动态 import 懒加载，配合 Vite 自动代码分割，
// 首屏只加载当前路由所需的 chunk，其余按需加载。
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/modules/home/pages/HomePage.vue'),
    meta: { title: '首页', layout: 'default' },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/modules/auth/pages/LoginPage.vue'),
    meta: { title: '登录', layout: 'blank' },
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('@/modules/dashboard/pages/DashboardPage.vue'),
    meta: { title: '面板', layout: 'default', requiresAuth: true, wide: true },
  },
  {
    path: '/notes',
    name: 'notes',
    component: () => import('@/modules/notes/pages/NotesPage.vue'),
    meta: { title: '笔记', layout: 'default', requiresAuth: true },
  },
  {
    path: '/notes/square',
    name: 'notes-square',
    component: () => import('@/modules/notes/pages/NotesSquarePage.vue'),
    meta: { title: '笔记广场', layout: 'default', requiresAuth: true, wide: true },
  },
  {
    path: '/notes/new',
    name: 'note-new',
    component: () => import('@/modules/notes/pages/NotesEditorPage.vue'),
    meta: { title: '新建笔记', layout: 'default', requiresAuth: true, fullBleed: true },
  },
  {
    path: '/notes/:id/view',
    name: 'note-public',
    component: () => import('@/modules/notes/pages/NotePublicPage.vue'),
    meta: { title: '公开笔记', layout: 'default', requiresAuth: true, wide: true },
  },
  {
    path: '/notes/:id/edit',
    name: 'note-edit',
    component: () => import('@/modules/notes/pages/NotesEditorPage.vue'),
    meta: { title: '编辑笔记', layout: 'default', requiresAuth: true, fullBleed: true },
  },
  {
    path: '/friends',
    name: 'friends',
    component: () => import('@/modules/friends/pages/FriendsPage.vue'),
    meta: { title: '笔友', layout: 'default', requiresAuth: true },
  },
  {
    path: '/friends/:userId/profile',
    name: 'friend-profile',
    component: () => import('@/modules/friends/pages/FriendProfilePage.vue'),
    meta: { title: '笔友资料', layout: 'default', requiresAuth: true, wide: true },
  },
  {
    path: '/chats',
    redirect: '/friends',
    meta: { title: '消息' },
  },
  {
    path: '/chats/:userId',
    name: 'chat',
    component: () => import('@/modules/chat/pages/ChatsPage.vue'),
    meta: { title: '消息', layout: 'default', requiresAuth: true, fullBleed: true },
  },
  {
    path: '/profile',
    name: 'profile',
    component: () => import('@/modules/auth/pages/ProfilePage.vue'),
    meta: { title: '个人中心', layout: 'default', requiresAuth: true },
  },
  {
    path: '/403',
    name: 'forbidden',
    component: () => import('@/modules/home/pages/ForbiddenPage.vue'),
    meta: { title: '访问受限', layout: 'blank' },
  },
  {
    path: '/500',
    name: 'server-error',
    component: () => import('@/modules/home/pages/ServerErrorPage.vue'),
    meta: { title: '服务异常', layout: 'blank' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/modules/home/pages/NotFoundPage.vue'),
    meta: { title: '页面未找到', layout: 'blank' },
  },
]
