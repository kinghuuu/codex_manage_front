<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Expand, Fold, House, Setting, User, Tickets, Message } from '@element-plus/icons-vue'
import { baseMenus } from '@/router/baseMenus'

const route = useRoute()
const isCollapse = ref(false)

const menuIconMap = {
  House,
  Setting,
  User,
  Tickets,
  Message,
}

const activeMenu = computed(() => route.path)

/**
 * 根据菜单元信息中的图标名称获取 Element Plus 图标组件。
 * @param {string} iconName 菜单 meta.icon 中配置的图标名称。
 * @returns {object | undefined} 返回可传给 el-icon 的图标组件；未配置时返回 undefined。
 */
const getMenuIcon = (iconName) => {
  return menuIconMap[iconName]
}

/**
 * 切换左侧菜单的展开和收缩状态。
 * @returns {void} 该函数只修改侧边栏展示状态，不返回业务数据。
 */
const toggleMenu = () => {
  isCollapse.value = !isCollapse.value
}
</script>

<template>
  <el-container class="main-layout">
    <el-aside class="main-sidebar" :width="isCollapse ? '64px' : '220px'">
      <div class="main-brand" :class="{ 'is-collapse': isCollapse }">
        <span class="main-brand__logo">C</span>
        <span v-show="!isCollapse" class="main-brand__name">管理平台</span>
      </div>

      <el-menu
        class="main-menu"
        :collapse="isCollapse"
        :collapse-transition="false"
        :default-active="activeMenu"
        router
      >
        <template v-for="menu in baseMenus" :key="menu.path">
          <el-sub-menu v-if="menu.children?.length" :index="menu.path">
            <template #title>
              <el-icon v-if="getMenuIcon(menu.meta?.icon)">
                <component :is="getMenuIcon(menu.meta?.icon)" />
              </el-icon>
              <span>{{ menu.meta?.title }}</span>
            </template>

            <el-menu-item v-for="child in menu.children" :key="child.path" :index="child.path">
              <el-icon v-if="getMenuIcon(child.meta?.icon)">
                <component :is="getMenuIcon(child.meta?.icon)" />
              </el-icon>
              <template #title>{{ child.meta?.title }}</template>
            </el-menu-item>
          </el-sub-menu>

          <el-menu-item v-else :index="menu.path">
            <el-icon v-if="getMenuIcon(menu.meta?.icon)">
              <component :is="getMenuIcon(menu.meta?.icon)" />
            </el-icon>
            <template #title>{{ menu.meta?.title }}</template>
          </el-menu-item>
        </template>
      </el-menu>
    </el-aside>

    <el-container class="main-body">
      <el-header class="main-header">
        <el-button class="main-collapse" text @click="toggleMenu">
          <el-icon :size="20">
            <component :is="isCollapse ? Expand : Fold" />
          </el-icon>
        </el-button>
        <div class="main-header__title">{{ route.meta.title || '首页' }}</div>
      </el-header>

      <el-main class="main-content">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped lang="scss">
.main-layout {
  width: 100%;
  min-height: 100%;
  background: #f5f7fb;
}

.main-sidebar {
  overflow: hidden;
  background: #ffffff;
  border-right: 1px solid #e5eaf3;
  transition: width 0.2s ease;
}

.main-brand {
  display: flex;
  gap: 10px;
  align-items: center;
  height: 56px;
  padding: 0 16px;
  border-bottom: 1px solid #e5eaf3;

  &.is-collapse {
    justify-content: center;
    padding: 0;
  }
}

.main-brand__logo {
  display: inline-flex;
  flex: 0 0 32px;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  color: #ffffff;
  font-size: 16px;
  font-weight: 700;
  background: #2563eb;
  border-radius: 8px;
}

.main-brand__name {
  overflow: hidden;
  color: #1f2937;
  font-size: 16px;
  font-weight: 700;
  white-space: nowrap;
}

.main-menu {
  height: calc(100% - 56px);
  border-right: 0;

  :deep(.el-menu-item),
  :deep(.el-sub-menu__title) {
    height: 46px;
    margin: 4px 8px;
    border-radius: 8px;
  }

  :deep(.el-menu-item.is-active) {
    color: #2563eb;
    background: #eff6ff;
  }
}

.main-body {
  min-width: 0;
}

.main-header {
  display: flex;
  gap: 12px;
  align-items: center;
  height: 56px;
  padding: 0 20px;
  background: #ffffff;
  border-bottom: 1px solid #e5eaf3;
}

.main-collapse {
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 8px;
}

.main-header__title {
  color: #1f2937;
  font-size: 16px;
  font-weight: 700;
}

.main-content {
  min-height: calc(100vh - 56px);
  padding: 20px;
  background: #f5f7fb;
}
</style>
