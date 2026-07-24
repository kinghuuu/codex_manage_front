import { createRouter, createWebHistory } from 'vue-router'
import { ElMessage } from 'element-plus'
import { baseMenus } from './baseMenus'

const routes = [
  {
    path: '/',
    redirect: '/login',
  },
  {
    path: '/login',
    name: 'login',
    meta: {
      title: '登录页',
      icon: '',
    },
    component: () => import('@/views/login/index.vue'),
  },
  {
    path: '/main',
    name: 'Main',
    component: () => import('@/views/main/index.vue'),
    redirect: '/home',
    children: baseMenus,
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

// router.beforeEach((to) => {
//   if (to.path === '/login') return true
//   try {
//     const raw = localStorage.getItem('localUserInfoStorage')
//     if (!raw) {
//       ElMessage.warning('登录已过期，请重新登录')
//       return '/login'
//     }
//     const userInfo = JSON.parse(raw)
//     if (!userInfo.id) {
//       ElMessage.warning('登录已过期，请重新登录')
//       return '/login'
//     }
//   } catch {
//     return '/login'
//   }
//   return true
// })

export default router
