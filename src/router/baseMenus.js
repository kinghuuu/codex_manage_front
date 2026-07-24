export const baseMenus = [
  {
    path: '/home',
    name: 'Home',
    meta: {
      title: '首页',
      icon: 'House',
    },
    component: () => import('@/views/home/index.vue'),
  },
  {
    path: '/news',
    name: 'News',
    meta: {
      title: '新闻',
      icon: 'Tickets',
    },
    component: () => import('@/views/news/index.vue'),
  },
  {
    path: '/config',
    name: 'Config',
    redirect: '/config/user',
    meta: {
      title: '配置',
      icon: 'Setting',
    },
    children: [
      {
        path: '/config/user',
        name: 'ConfigUser',
        meta: {
          title: '用户',
          icon: 'User',
        },
        component: () => import('@/views/config/user/index.vue'),
      },
    ],
  },
]
