import { createApp } from 'vue'
import App from './App.vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import pinia from '@/store'
import router from '@/router'
import '@/assets/style/index.scss'

const app = createApp(App)

app.use(ElementPlus, {
  locale: zhCn,
  size: 'default',
  zIndex: 3000,
})

app.use(pinia)
app.use(router)

app.mount('#app')
