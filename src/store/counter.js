import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/**
 * 使用组合式API写法
 * 按规范，命名最好含有 store 的名字，且以 `use` 开头，以 `Store` 结尾。
 * 第一个参数是你的应用中 Store 的唯一 ID。
 * ref() 就是 state 属性
 * computed() 就是 getters
 * function() 就是 actions
 * 注意，要让 pinia 正确识别 state，你必须在 setup store 中返回 state 的所有属性。
 * 这意味着，你不能在 store 中使用私有属性。不完整返回会影响 SSR ，开发工具和其他插件的正常运行。
 */
export const useCounterStore = defineStore('counter', () => {
  const count = ref(0)
  const doubleCount = computed(() => count.value * 2)

  function increment() {
    count.value++
  }

  function decrement() {
    count.value--
  }

  return { count, doubleCount, increment, decrement }
})
