import axios from 'axios'
import { ElMessage } from 'element-plus'
import { getToken } from '@/utils/storage/token'
import router from '@/router'

const service = axios.create({
  withCredentials: false, // 浏览器在跨域请求中不会发送凭据（如 cookies）
  timeout: 600000, // 暂定10分钟
})

service.interceptors.request.use(
  (config) => {
    if (!getToken() && router?.currentRoute?.value.path != '/login') {
      router.push('/')
      return Promise.reject(new Error('No token found'))
    }
    config.headers['Authorization'] = `Bearer ${getToken()}`
    return config // 放行
  },
  (error) => {
    return Promise.reject(error)
  },
)

service.interceptors.response.use(
  (response) => {
    return response
  },
  (error) => {
    if (error && error.response) {
      switch (error.response.status) {
        case 400:
          ElMessage({
            type: 'warning',
            message: '请求错误',
            showClose: true,
          })
          break
        case 401:
          ElMessage({
            type: 'warning',
            message: '授权过期，请重新登录',
            showClose: true,
          })
          router.push({
            path: '/login',
          })
          break
        case 403:
          ElMessage({
            type: 'warning',
            message: '拒绝访问',
            showClose: true,
          })
          router.push({
            path: '/login',
          })
          break
        case 404:
          ElMessage({
            type: 'warning',
            message: `请求地址出错: ${error.response.config.url}`,
            showClose: true,
          })
          break
        case 408:
          ElMessage({
            type: 'warning',
            message: '请求超时',
            showClose: true,
          })
          break
        case 500:
          ElMessage({
            type: 'warning',
            message: '服务器内部错误',
            showClose: true,
          })
          break
        case 501:
          ElMessage({
            type: 'warning',
            message: '服务未实现',
            showClose: true,
          })
          break
        case 502:
          ElMessage({
            type: 'warning',
            message: '网关错误',
            showClose: true,
          })
          break
        case 503:
          ElMessage({
            type: 'warning',
            message: '服务不可用',
            showClose: true,
          })
          break
        case 504:
          ElMessage({
            type: 'warning',
            message: '网关超时',
            showClose: true,
          })
          break
        case 505:
          ElMessage({
            type: 'warning',
            message: 'HTTP版本不受支持',
            showClose: true,
          })
          break
        default:
          ElMessage({
            type: 'warning',
            message: '未知错误，请联系管理员',
            showClose: true,
          })
      }
    }
    return Promise.reject(error)
  },
)

export default service
