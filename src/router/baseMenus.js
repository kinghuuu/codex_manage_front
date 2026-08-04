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
    path: '/chat',
    name: 'Chat',
    meta: {
      title: '聊天',
      icon: 'Message',
    },
    component: () => import('@/views/chat/index.vue'),
  },
  {
    path: '/newsCenter',
    name: 'NewsCenter',
    redirect: '/newsCenter/news',
    meta: {
      title: '新闻中心',
      icon: 'Tickets',
    },
    children: [
      {
        path: '/newsCenter/news',
        name: 'NewsCenterNews',
        meta: {
          title: '新闻',
          icon: 'Tickets',
        },
        component: () => import('@/views/newsCenter/news/index.vue'),
      },
      {
        path: '/newsCenter/history',
        name: 'NewsCenterHistory',
        meta: {
          title: '历史记录',
          icon: 'Tickets',
        },
        component: () => import('@/views/newsCenter/history/index.vue'),
      },
      {
        path: '/newsCenter/favorite',
        name: 'NewsCenterFavorite',
        meta: {
          title: '收藏',
          icon: 'Tickets',
        },
        component: () => import('@/views/newsCenter/favorite/index.vue'),
      },
    ],
  },
  {
    path: '/config',
    name: 'Config',
    redirect: '/config/user',
    meta: {
      title: '系统配置',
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
