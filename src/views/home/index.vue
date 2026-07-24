<script setup>
import { useCounterStore } from '@/store/counter.js'

const store = useCounterStore()
</script>

<template>
  <div class="home">
    <div>count: {{ store.count }}</div>
    <div>doubleCount: {{ store.doubleCount }}</div>
    <el-button @click="store.increment">增加</el-button>
    <el-button @click="store.decrement">减少</el-button>
  </div>
</template>
