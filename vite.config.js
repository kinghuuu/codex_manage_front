import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { runInNewContext } from 'node:vm'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const loadAppSettings = () => {
  const settingsPath = fileURLToPath(new URL('./public/settings.js', import.meta.url))
  const sandbox = { window: {} }

  try {
    runInNewContext(readFileSync(settingsPath, 'utf-8'), sandbox, {
      filename: settingsPath,
      timeout: 1000,
    })
  } catch (error) {
    console.warn('[vite] Failed to load public/settings.js:', error.message)
  }

  return sandbox.window.APP_SETTINGS || {}
}

const LOCAL_TEST = String(loadAppSettings().VITE_LOCAL_TEST || '').trim()
const DIFY_TARGET = String(loadAppSettings().DIFY_TARGET || 'http://192.168.111.101:55080').replace(/\/+$/, '')

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '0.0.0.0', // 允许同一个局域网下的其他人也能访问这个服务
    port: 8123, // 设置服务启动的端口号
    open: true, // 设置服务启动时是否自动打开浏览器
    cors: true, // 允许跨域
    proxy: {
      '/axios': {
        target: LOCAL_TEST,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/axios/, ''),
      },
      '/dify': {
        target: DIFY_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/dify/, ''),
      },
    },
  },
})