<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Lock, User } from '@element-plus/icons-vue'
import { loginApi, registerApi } from '@/api/login'
import { setToken } from '@/utils/storage/token'
import { setUserInfo } from '@/utils/storage/userInfo'

const router = useRouter()
const activeMode = ref('login')
const loginFormRef = ref()
const registerFormRef = ref()
const loading = ref(false)

const loginForm = reactive({
  username: '',
  password: '',
})

const registerForm = reactive({
  username: '',
  password: '',
  confirmPassword: '',
})

const submitText = computed(() => (activeMode.value === 'login' ? '登录' : '注册'))

/**
 * 校验确认密码是否与注册密码一致。
 * @param {object} rule Element Plus 表单校验规则对象，本函数不需要读取该参数。
 * @param {string} value 用户输入的确认密码。
 * @param {Function} callback Element Plus 校验回调，传入 Error 表示校验失败。
 * @returns {void} 该函数通过 callback 返回校验结果，不直接返回业务数据。
 */
const validateConfirmPassword = (rule, value, callback) => {
  if (!value) {
    callback(new Error('请再次输入密码'))
    return
  }

  if (value !== registerForm.password) {
    callback(new Error('两次输入的密码不一致'))
    return
  }

  callback()
}

const loginRules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

const registerRules = {
  username: [
    { required: true, message: '请输入账号', trigger: 'blur' },
    { min: 3, max: 24, message: '账号长度需为 3-24 个字符', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, max: 32, message: '密码长度需为 6-32 个字符', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请输入确认密码', trigger: 'blur' },
    { validator: validateConfirmPassword, trigger: 'blur' },
  ],
}

/**
 * 切换登录和注册模式，并清理当前表单的校验状态。
 * @param {string} mode 目标模式，可选值为 login 或 register。
 * @returns {void} 该函数只更新页面状态，不返回数据。
 */
const switchMode = (mode) => {
  activeMode.value = mode

  requestAnimationFrame(() => {
    loginFormRef.value?.clearValidate()
    registerFormRef.value?.clearValidate()
  })
}

/**
 * 从接口响应中提取实际业务数据，兼容 res.data 包裹或直接返回对象的情况。
 * @param {object} response 登录或注册接口返回值。
 * @returns {object} 提取后的业务数据对象；无法提取时返回空对象。
 */
const pickPayload = (response) => {
  if (!response || typeof response !== 'object') return {}

  if (response.data && typeof response.data === 'object') {
    return response.data
  }

  return response
}

/**
 * 判断接口响应是否表示业务成功。
 * @param {object} response 登录或注册接口返回值。
 * @returns {boolean} 返回 true 表示成功；返回 false 表示后端明确返回失败。
 */
const isBusinessSuccess = (response) => {
  const code = response?.code ?? response?.status

  if (code === undefined || code === null) return true
  if (typeof code === 'number') return code === 0 || code === 200
  if (typeof code === 'string') return ['0', '200', 'success', 'ok'].includes(code.toLowerCase())

  return Boolean(response?.success)
}

/**
 * 从接口响应中提取后端错误提示。
 * @param {object} response 登录或注册接口返回值。
 * @param {string} fallback 未提取到错误文案时使用的默认提示。
 * @returns {string} 可直接展示给用户的错误文案。
 */
const normalizeErrorMessage = (response, fallback) => {
  return response?.message || response?.msg || response?.detail || response?.error || fallback
}

/**
 * 从登录响应中读取 token 字段。
 * @param {object} response 登录接口返回值。
 * @returns {string} 读取到的 token；不存在时返回空字符串。
 */
const extractToken = (response) => {
  const payload = pickPayload(response)

  return payload.token || payload.access_token || payload.accessToken || response?.token || ''
}

/**
 * 保存登录态到浏览器本地存储，供请求拦截器和后续页面读取。
 * @param {object} response 登录接口返回值。
 * @returns {void} 该函数负责持久化登录信息，不返回数据。
 */
const persistLoginState = (response) => {
  const payload = pickPayload(response)
  const token = extractToken(response)

  if (token) {
    setToken(token)
  }

  setUserInfo(JSON.stringify(payload.userInfo || payload.user || payload))
}

/**
 * 提交登录表单，成功后保存登录态并跳转到主页面。
 * @returns {Promise<void>} 异步流程完成后没有返回业务数据。
 */
const submitLogin = async () => {
  if (!loginFormRef.value) return

  await loginFormRef.value.validate(async (valid) => {
    if (!valid) return

    loading.value = true
    try {
      const response = await loginApi({
        username: loginForm.username.trim(),
        password: loginForm.password,
      })

      if (!isBusinessSuccess(response)) {
        ElMessage.warning(normalizeErrorMessage(response, '登录失败，请检查账号或密码'))
        return
      }

      persistLoginState(response)
      ElMessage.success('登录成功')
      router.replace('/main')
    } finally {
      loading.value = false
    }
  })
}

/**
 * 提交注册表单，成功后切换回登录模式并回填账号。
 * @returns {Promise<void>} 异步流程完成后没有返回业务数据。
 */
const submitRegister = async () => {
  if (!registerFormRef.value) return

  await registerFormRef.value.validate(async (valid) => {
    if (!valid) return

    loading.value = true
    try {
      const response = await registerApi({
        username: registerForm.username.trim(),
        password: registerForm.password,
      })

      if (!isBusinessSuccess(response)) {
        ElMessage.warning(normalizeErrorMessage(response, '注册失败，请稍后重试'))
        return
      }

      loginForm.username = registerForm.username.trim()
      loginForm.password = ''
      registerForm.password = ''
      registerForm.confirmPassword = ''
      ElMessage.success('注册成功，请登录')
      switchMode('login')
    } finally {
      loading.value = false
    }
  })
}

/**
 * 根据当前模式分发登录或注册提交逻辑。
 * @returns {Promise<void>} 异步流程完成后没有返回业务数据。
 */
const handleSubmit = async () => {
  if (activeMode.value === 'login') {
    await submitLogin()
    return
  }

  await submitRegister()
}
</script>

<template>
  <main class="login-page">
    <section class="login-visual" aria-hidden="true">
      <div class="login-visual__badge">Codex Manage Front</div>
      <h1>管理后台</h1>
      <p>简洁、稳定的前端工作台入口。</p>
      <div class="login-visual__panel">
        <span></span>
        <span></span>
        <span></span>
      </div>
    </section>

    <section class="login-card">
      <div class="login-card__header">
        <p class="login-card__eyebrow">Welcome back</p>
        <h2>{{ activeMode === 'login' ? '账号登录' : '创建账号' }}</h2>
        <p class="login-card__desc">
          {{ activeMode === 'login' ? '请输入账号和密码进入管理后台' : '填写账号信息后即可返回登录' }}
        </p>
      </div>

      <transition name="login-form-fade" mode="out-in">
        <el-form
          v-if="activeMode === 'login'"
          ref="loginFormRef"
          key="login"
          :model="loginForm"
          :rules="loginRules"
          class="login-form"
          label-position="top"
          @keyup.enter="handleSubmit"
        >
          <el-form-item label="账号" prop="username">
            <el-input v-model="loginForm.username" placeholder="请输入账号" :prefix-icon="User" clearable />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input
              v-model="loginForm.password"
              placeholder="请输入密码"
              :prefix-icon="Lock"
              show-password
              type="password"
            />
          </el-form-item>
        </el-form>

        <el-form
          v-else
          ref="registerFormRef"
          key="register"
          :model="registerForm"
          :rules="registerRules"
          class="login-form"
          label-position="top"
          @keyup.enter="handleSubmit"
        >
          <el-form-item label="账号" prop="username">
            <el-input v-model="registerForm.username" placeholder="请输入 3-24 位账号" :prefix-icon="User" clearable />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input
              v-model="registerForm.password"
              placeholder="请输入 6-32 位密码"
              :prefix-icon="Lock"
              show-password
              type="password"
            />
          </el-form-item>
          <el-form-item label="确认密码" prop="confirmPassword">
            <el-input
              v-model="registerForm.confirmPassword"
              placeholder="请再次输入密码"
              :prefix-icon="Lock"
              show-password
              type="password"
            />
          </el-form-item>
        </el-form>
      </transition>

      <el-button class="login-submit" type="primary" :loading="loading" @click="handleSubmit">
        {{ submitText }}
      </el-button>

      <div class="login-card__footer">
        <template v-if="activeMode === 'login'">
          <span>还没有账号？</span>
          <el-link type="primary" underline="hover" @click="switchMode('register')">立即注册</el-link>
        </template>
        <template v-else>
          <span>已有账号？</span>
          <el-link type="primary" underline="hover" @click="switchMode('login')">返回登录</el-link>
        </template>
      </div>
    </section>
  </main>
</template>

<style scoped lang="scss">
.login-page {
  display: grid;
  grid-template-columns: minmax(320px, 520px) minmax(360px, 420px);
  gap: 72px;
  align-items: center;
  justify-content: center;
  min-height: 100%;
  padding: 48px 32px;
  overflow: hidden;
  box-sizing: border-box;
  color: #152033;
  background:
    linear-gradient(115deg, rgba(37, 99, 235, 0.1) 0%, transparent 34%),
    linear-gradient(300deg, rgba(16, 185, 129, 0.12) 0%, transparent 32%),
    linear-gradient(135deg, #f7fbff 0%, #eef6f3 100%);
}

.login-visual {
  position: relative;
  max-width: 520px;
  animation: loginRise 0.7s ease both;

  &::before {
    position: absolute;
    top: -34px;
    left: -28px;
    z-index: 0;
    display: block;
    width: 220px;
    height: 220px;
    content: '';
    background-image:
      linear-gradient(rgba(37, 99, 235, 0.08) 1px, transparent 1px),
      linear-gradient(90deg, rgba(37, 99, 235, 0.08) 1px, transparent 1px);
    background-size: 22px 22px;
    mask-image: linear-gradient(135deg, #000 0%, transparent 72%);
  }

  h1,
  p,
  &__badge,
  &__panel {
    position: relative;
    z-index: 1;
  }

  h1 {
    margin: 22px 0 14px;
    font-size: 48px;
    font-weight: 700;
    line-height: 1.08;
    letter-spacing: 0;
  }

  p {
    max-width: 360px;
    margin: 0;
    color: #607087;
    font-size: 18px;
    line-height: 1.7;
  }
}

.login-visual__badge {
  display: inline-flex;
  align-items: center;
  min-height: 34px;
  padding: 0 14px;
  color: #2563eb;
  font-size: 13px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.8);
  border: 1px solid rgba(37, 99, 235, 0.12);
  border-radius: 999px;
  box-shadow: 0 10px 30px rgba(37, 99, 235, 0.08);
}

.login-visual__panel {
  display: grid;
  gap: 14px;
  width: min(420px, 90%);
  margin-top: 56px;
  padding: 22px;
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 8px;
  box-shadow: 0 24px 70px rgba(21, 32, 51, 0.08);
  backdrop-filter: blur(12px);

  span {
    display: block;
    height: 12px;
    background: linear-gradient(90deg, rgba(58, 134, 255, 0.28), rgba(16, 185, 129, 0.2));
    border-radius: 999px;

    &:nth-child(1) {
      width: 72%;
    }

    &:nth-child(2) {
      width: 92%;
    }

    &:nth-child(3) {
      width: 58%;
    }
  }
}

.login-card {
  width: 100%;
  box-sizing: border-box;
  padding: 36px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 8px;
  box-shadow: 0 26px 72px rgba(21, 32, 51, 0.14);
  backdrop-filter: blur(16px);
  animation: loginRise 0.7s 0.08s ease both;
}

.login-card__header {
  margin-bottom: 26px;

  h2 {
    margin: 6px 0 8px;
    font-size: 28px;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: 0;
  }
}

.login-card__eyebrow {
  margin: 0;
  color: #2563eb;
  font-size: 13px;
  font-weight: 600;
}

.login-card__desc {
  margin: 0;
  color: #64748b;
  font-size: 14px;
  line-height: 1.7;
}

.login-form {
  min-height: 190px;

  :deep(.el-form-item) {
    margin-bottom: 20px;
  }

  :deep(.el-form-item__label) {
    padding-bottom: 7px;
    color: #344256;
    font-weight: 600;
  }

  :deep(.el-input__wrapper) {
    min-height: 46px;
    padding: 0 14px;
    background: #f9fbfd;
    border-radius: 8px;
    box-shadow: inset 0 0 0 1px rgba(100, 116, 139, 0.18);
    transition:
      background 0.2s ease,
      box-shadow 0.2s ease;

    &.is-focus {
      background: #ffffff;
      box-shadow:
        inset 0 0 0 1px #3a86ff,
        0 0 0 3px rgba(58, 134, 255, 0.12);
    }
  }
}

.login-submit {
  width: 100%;
  height: 46px;
  margin-top: 4px;
  font-size: 15px;
  font-weight: 700;
  border-radius: 8px;
  box-shadow: 0 12px 24px rgba(37, 99, 235, 0.22);
}

.login-card__footer {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  min-height: 24px;
  margin-top: 18px;
  color: #64748b;
  font-size: 13px;

  :deep(.el-link) {
    font-size: 13px;
    font-weight: 600;
  }
}

.login-form-fade-enter-active,
.login-form-fade-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.login-form-fade-enter-from,
.login-form-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@keyframes loginRise {
  from {
    opacity: 0;
    transform: translateY(18px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 860px) {
  .login-page {
    grid-template-columns: 1fr;
    padding: 28px 18px;
  }

  .login-visual {
    display: none;
  }

  .login-card {
    max-width: 440px;
    margin: 0 auto;
    padding: 30px 22px;
  }
}

@media (max-width: 420px) {
  .login-card__header h2 {
    font-size: 25px;
  }
}
</style>
