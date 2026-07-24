<script setup></script>

<template>
  <div class="app">
    <el-config-provider>
      <router-view />
    </el-config-provider>
  </div>
</template>

<style scoped lang="scss">
.app {
  width: 100%;
  height: 100%;
}
</style>
