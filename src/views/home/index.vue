<script setup>
import { useCounterStore } from '@/store/counter.js'
import { getUserListApi } from '@/api/config/user.js'

const store = useCounterStore()

const getUserListFn = async () => {
  const res = await getUserListApi()
  if (res.code === 200) {
    console.log(res.data)
  }
}
</script>

<template>
  <div class="home">
    <div>count: {{ store.count }}</div>
    <div>doubleCount: {{ store.doubleCount }}</div>
    <el-button @click="store.increment">增加</el-button>
    <el-button @click="store.decrement">减少</el-button>

    <el-button @click="getUserListFn">获取用户列表</el-button>
  </div>
</template>
