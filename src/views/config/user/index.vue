<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Edit, Plus, Refresh, Search } from '@element-plus/icons-vue'
import { createUserApi, deleteUserApi, getUserInfoApi, getUserListApi, updateUserApi } from '@/api/config/user'

const tableLoading = ref(false)
const submitLoading = ref(false)
const dialogVisible = ref(false)
const dialogMode = ref('create')
const userFormRef = ref()

const queryForm = reactive({
  username: '',
  real_name: '',
  phone: '',
})

const pageInfo = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
})

const tableData = ref([])

const userForm = reactive({
  id: '',
  username: '',
  password: '',
  confirmPassword: '',
  real_name: '',
  phone: '',
  email: '',
  avatar: '',
  gender: 'unknown',
  is_active: true,
  is_superuser: false,
  remark: '',
})

const genderOptions = [
  { label: '未知', value: 'unknown' },
  { label: '男', value: 'male' },
  { label: '女', value: 'female' },
]

/**
 * 校验密码字段，新增用户时必填，编辑用户时允许留空表示不修改密码。
 * @param {object} rule Element Plus 表单校验规则对象，本函数不使用该参数。
 * @param {string} value 用户输入的密码。
 * @param {Function} callback Element Plus 表单校验回调。
 * @returns {void} 该函数通过 callback 返回校验结果，不直接返回数据。
 */
const validatePassword = (rule, value, callback) => {
  if (dialogMode.value === 'edit' && !value) {
    callback()
    return
  }

  if (!value) {
    callback(new Error('请输入密码'))
    return
  }

  if (value.length < 6 || value.length > 32) {
    callback(new Error('密码长度需为 6-32 个字符'))
    return
  }

  callback()
}

/**
 * 校验确认密码是否与密码一致，编辑用户且未填写密码时跳过校验。
 * @param {object} rule Element Plus 表单校验规则对象，本函数不使用该参数。
 * @param {string} value 用户输入的确认密码。
 * @param {Function} callback Element Plus 表单校验回调。
 * @returns {void} 该函数通过 callback 返回校验结果，不直接返回数据。
 */
const validateConfirmPassword = (rule, value, callback) => {
  if (dialogMode.value === 'edit' && !userForm.password && !value) {
    callback()
    return
  }

  if (!value) {
    callback(new Error('请再次输入密码'))
    return
  }

  if (value !== userForm.password) {
    callback(new Error('两次输入的密码不一致'))
    return
  }

  callback()
}
const userRules = {
  username: [
    { required: true, message: '请输入账号', trigger: 'blur' },
    { min: 3, max: 24, message: '账号长度需为 3-24 个字符', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { validator: validatePassword, trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请输入确认密码', trigger: 'blur' },
    { validator: validateConfirmPassword, trigger: 'blur' },
  ],
  real_name: [{ max: 30, message: '姓名不能超过 30 个字符', trigger: 'blur' }],
  phone: [{ pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号', trigger: 'blur' }],
  email: [{ type: 'email', message: '请输入正确的邮箱地址', trigger: 'blur' }],
  avatar: [{ type: 'url', message: '请输入正确的头像地址', trigger: 'blur' }],
  remark: [{ max: 200, message: '备注不能超过 200 个字符', trigger: 'blur' }],
}

/**
 * 从接口响应中提取实际业务数据，兼容 data 包裹、items/list/records 包裹或直接返回数组的情况。
 * @param {object|Array} response 用户接口返回值。
 * @returns {object|Array} 提取后的业务数据。
 */
const pickPayload = (response) => {
  if (!response || typeof response !== 'object') return response
  if (response.data !== undefined) return response.data

  return response
}

/**
 * 判断接口响应是否表示业务成功。
 * @param {object} response 用户接口返回值。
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
 * 从接口响应中提取可展示的错误信息。
 * @param {object} response 用户接口返回值。
 * @param {string} fallback 未读取到后端提示时使用的默认文案。
 * @returns {string} 可展示给用户的错误信息。
 */
const getErrorMessage = (response, fallback) => {
  return response?.message || response?.msg || response?.detail || response?.error || fallback
}

/**
 * 从用户对象中读取主键，兼容不同后端字段命名。
 * @param {object} row 用户表格行数据。
 * @returns {string|number} 用户主键；未读取到时返回空字符串。
 */
const getUserId = (row) => {
  return row?.id ?? row?.userId ?? row?._id ?? ''
}

/**
 * 将接口列表响应统一转换成表格数组。
 * @param {object|Array} response 用户列表接口返回值。
 * @returns {Array} 可直接绑定到 el-table 的用户数组。
 */
const normalizeUserList = (response) => {
  const payload = pickPayload(response)

  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.items)) return payload.items
  if (Array.isArray(payload?.list)) return payload.list
  if (Array.isArray(payload?.records)) return payload.records
  if (Array.isArray(payload?.rows)) return payload.rows
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.list)) return response.list
  if (Array.isArray(response?.records)) return response.records

  return []
}

/**
 * 从列表响应中读取分页总数，接口未返回总数时使用当前列表长度兜底。
 * @param {object|Array} response 用户列表接口返回值。
 * @param {Array} list 当前页用户列表。
 * @returns {number} 表格分页总数。
 */
const normalizeTotal = (response, list) => {
  const payload = pickPayload(response)
  const total = payload?.total ?? payload?.count ?? response?.total ?? response?.count

  return Number.isFinite(Number(total)) ? Number(total) : list.length
}

/**
 * 将后端返回的性别值转换为页面下拉框可识别的值。
 * @param {string|number|null|undefined} value 后端返回的性别值。
 * @returns {string} 页面性别选项值。
 */
const normalizeGender = (value) => {
  if (value === 1 || value === '1' || value === 'male' || value === '男') return 'male'
  if (value === 2 || value === '2' || value === 'female' || value === '女') return 'female'
  if (value === 3 || value === '3' || value === 'other' || value === '其他') return 'other'

  return 'unknown'
}

/**
 * 将任意真假值转换为布尔值，兼容 1/0、true/false 字符串和空值。
 * @param {boolean|number|string|null|undefined} value 后端返回的真假值。
 * @param {boolean} fallback 值为空或无法识别时使用的默认值。
 * @returns {boolean} 转换后的布尔值。
 */
const normalizeBoolean = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value === 1
  if (typeof value === 'string') return ['true', '1', 'yes', 'y'].includes(value.toLowerCase())

  return fallback
}

/**
 * 根据性别值获取展示文案。
 * @param {string|number|null|undefined} value 后端或表单中的性别值。
 * @returns {string} 表格中展示的性别文案。
 */
const getGenderLabel = (value) => {
  return genderOptions.find((item) => item.value === normalizeGender(value))?.label || '未知'
}

/**
 * 格式化日期时间字段，空值展示占位符。
 * @param {string|number|Date} value 后端返回的日期时间值。
 * @returns {string} 可读的日期时间文本。
 */
const formatDateTime = (value) => {
  if (!value) return '-'
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return String(value)

  return date.toLocaleString('zh-CN', { hour12: false })
}

/**
 * 组装用户列表查询参数。
 * @returns {object} 可传给列表接口的查询参数。
 */
const buildQueryParams = () => {
  return {
    page: pageInfo.page,
    pageSize: pageInfo.pageSize,
    username: queryForm.username.trim() || undefined,
    real_name: queryForm.real_name.trim() || undefined,
    phone: queryForm.phone.trim() || undefined,
  }
}

/**
 * 请求用户列表并刷新表格数据。
 * @returns {Promise<void>} 列表加载完成后不返回业务数据。
 */
const loadUserList = async () => {
  tableLoading.value = true
  try {
    const response = await getUserListApi(buildQueryParams())

    if (!isBusinessSuccess(response)) {
      ElMessage.warning(getErrorMessage(response, '获取用户列表失败'))
      return
    }

    const list = normalizeUserList(response)
    tableData.value = list
    pageInfo.total = normalizeTotal(response, list)
  } finally {
    tableLoading.value = false
  }
}

/**
 * 重置查询条件并回到第一页。
 * @returns {void} 该函数只更新查询状态并触发列表刷新。
 */
const resetQuery = () => {
  queryForm.username = ''
  queryForm.real_name = ''
  queryForm.phone = ''
  pageInfo.page = 1
  loadUserList()
}

/**
 * 执行查询，并确保从第一页开始展示结果。
 * @returns {void} 该函数只更新分页状态并触发列表刷新。
 */
const handleSearch = () => {
  pageInfo.page = 1
  loadUserList()
}

/**
 * 将用户对象回填到弹窗表单中。
 * @param {object} user 用户列表行数据或详情数据。
 * @returns {void} 该函数只更新表单字段。
 */
const fillUserForm = (user = {}) => {
  userForm.id = getUserId(user)
  userForm.username = user.username || ''
  userForm.password = ''
  userForm.confirmPassword = ''
  userForm.real_name = user.real_name || ''
  userForm.phone = user.phone || ''
  userForm.email = user.email || ''
  userForm.avatar = user.avatar || ''
  userForm.gender = normalizeGender(user.gender)
  userForm.is_active = normalizeBoolean(user.is_active, true)
  userForm.is_superuser = normalizeBoolean(user.is_superuser, false)
  userForm.remark = user.remark || ''
}

/**
 * 重置用户弹窗表单数据和校验状态。
 * @returns {void} 该函数只清理表单状态。
 */
const resetUserForm = () => {
  fillUserForm({
    gender: 'unknown',
    is_active: true,
    is_superuser: false,
  })
  userFormRef.value?.clearValidate()
}

/**
 * 打开新增用户弹窗。
 * @returns {void} 该函数只更新弹窗状态。
 */
const openCreateDialog = () => {
  dialogMode.value = 'create'
  resetUserForm()
  dialogVisible.value = true
}

/**
 * 打开编辑用户弹窗，并优先请求用户详情回填表单。
 * @param {object} row 当前点击的用户表格行。
 * @returns {Promise<void>} 详情加载完成后不返回业务数据。
 */
const openEditDialog = async (row) => {
  const id = getUserId(row)
  if (!id) {
    ElMessage.warning('未读取到用户ID，无法编辑')
    return
  }

  dialogMode.value = 'edit'
  fillUserForm(row)
  dialogVisible.value = true

  try {
    const response = await getUserInfoApi(id)
    const payload = pickPayload(response)
    const detail = payload?.user || payload

    if (isBusinessSuccess(response) && detail && typeof detail === 'object') {
      fillUserForm(detail)
      userForm.id = getUserId(detail) || id
    }
  } catch {
    ElMessage.warning('用户详情加载失败，已使用列表数据回填')
  }
}

/**
 * 关闭用户弹窗并清理表单。
 * @returns {void} 该函数只更新弹窗和表单状态。
 */
const closeUserDialog = () => {
  dialogVisible.value = false
  resetUserForm()
}

/**
 * 根据当前表单字段组装新增或编辑接口参数。
 * @returns {object} 用户保存接口请求体。
 */
const buildSubmitPayload = () => {
  const payload = {
    username: userForm.username.trim(),
    real_name: userForm.real_name.trim(),
    phone: userForm.phone.trim(),
    email: userForm.email.trim(),
    avatar: userForm.avatar.trim(),
    gender: userForm.gender,
    is_active: userForm.is_active,
    is_superuser: userForm.is_superuser,
    remark: userForm.remark.trim(),
  }

  if (userForm.password) {
    payload.password = userForm.password
  }

  return payload
}

/**
 * 提交新增或编辑用户表单，成功后刷新列表。
 * @returns {Promise<void>} 保存完成后不返回业务数据。
 */
const submitUser = async () => {
  if (!userFormRef.value) return

  await userFormRef.value.validate(async (valid) => {
    if (!valid) return

    submitLoading.value = true
    try {
      const payload = buildSubmitPayload()
      const response =
        dialogMode.value === 'create' ? await createUserApi(payload) : await updateUserApi(userForm.id, payload)

      if (!isBusinessSuccess(response)) {
        ElMessage.warning(getErrorMessage(response, dialogMode.value === 'create' ? '新增用户失败' : '更新用户失败'))
        return
      }

      ElMessage.success(dialogMode.value === 'create' ? '新增用户成功' : '更新用户成功')
      closeUserDialog()
      loadUserList()
    } finally {
      submitLoading.value = false
    }
  })
}

/**
 * 删除用户前弹出确认框，确认后调用删除接口并刷新列表。
 * @param {object} row 当前点击的用户表格行。
 * @returns {Promise<void>} 删除完成后不返回业务数据。
 */
const deleteUser = async (row) => {
  const id = getUserId(row)
  if (!id) {
    ElMessage.warning('未读取到用户ID，无法删除')
    return
  }

  await ElMessageBox.confirm(`确定删除用户「${row.username || id}」吗？`, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    cancelButtonText: '取消',
  })

  const response = await deleteUserApi(id)
  if (!isBusinessSuccess(response)) {
    ElMessage.warning(getErrorMessage(response, '删除用户失败'))
    return
  }

  ElMessage.success('删除用户成功')
  if (tableData.value.length === 1 && pageInfo.page > 1) {
    pageInfo.page -= 1
  }
  loadUserList()
}

/**
 * 处理每页条数变化，并回到第一页重新加载数据。
 * @param {number} size 新的每页条数。
 * @returns {void} 该函数只更新分页状态并触发列表刷新。
 */
const handleSizeChange = (size) => {
  pageInfo.pageSize = size
  pageInfo.page = 1
  loadUserList()
}

/**
 * 处理页码变化并重新加载数据。
 * @param {number} page 新的页码。
 * @returns {void} 该函数只更新分页状态并触发列表刷新。
 */
const handlePageChange = (page) => {
  pageInfo.page = page
  loadUserList()
}

onMounted(() => {
  loadUserList()
})
</script>

<template>
  <section class="user-page">
    <div class="user-toolbar">
      <el-form class="user-search" :model="queryForm" inline @submit.prevent>
        <el-form-item label="账号">
          <el-input v-model="queryForm.username" placeholder="请输入账号" clearable @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item label="姓名">
          <el-input v-model="queryForm.real_name" placeholder="请输入姓名" clearable @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item label="手机号">
          <el-input v-model="queryForm.phone" placeholder="请输入手机号" clearable @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>

      <el-button type="primary" :icon="Plus" @click="openCreateDialog">新增用户</el-button>
    </div>

    <el-table v-loading="tableLoading" class="user-table" :data="tableData" border>
      <el-table-column prop="username" label="账号" min-width="140" show-overflow-tooltip />
      <el-table-column prop="real_name" label="姓名" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.real_name || '-' }}</template>
      </el-table-column>
      <el-table-column prop="phone" label="手机号" min-width="135" show-overflow-tooltip>
        <template #default="{ row }">{{ row.phone || '-' }}</template>
      </el-table-column>
      <el-table-column prop="email" label="邮箱" min-width="190" show-overflow-tooltip>
        <template #default="{ row }">{{ row.email || '-' }}</template>
      </el-table-column>
      <el-table-column prop="gender" label="性别" width="86" align="center">
        <template #default="{ row }">{{ getGenderLabel(row.gender) }}</template>
      </el-table-column>
      <el-table-column prop="is_active" label="状态" width="92" align="center">
        <template #default="{ row }">
          <el-tag :type="normalizeBoolean(row.is_active, true) ? 'success' : 'info'" size="small">
            {{ normalizeBoolean(row.is_active, true) ? '启用' : '停用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="is_superuser" label="超管" width="92" align="center">
        <template #default="{ row }">
          <el-tag :type="normalizeBoolean(row.is_superuser, false) ? 'danger' : 'info'" size="small">
            {{ normalizeBoolean(row.is_superuser, false) ? '是' : '否' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">{{ row.remark || '-' }}</template>
      </el-table-column>
      <el-table-column prop="createdAt" label="创建时间" min-width="170">
        <template #default="{ row }">
          {{ formatDateTime(row.createdAt || row.created_at || row.createTime) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="170" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link :icon="Edit" @click="openEditDialog(row)">编辑</el-button>
          <el-button type="danger" link :icon="Delete" @click="deleteUser(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="user-pagination">
      <el-pagination
        v-model:current-page="pageInfo.page"
        v-model:page-size="pageInfo.pageSize"
        background
        layout="total, sizes, prev, pager, next, jumper"
        :page-sizes="[10, 20, 50, 100]"
        :total="pageInfo.total"
        @size-change="handleSizeChange"
        @current-change="handlePageChange"
      />
    </div>

    <el-dialog
      v-model="dialogVisible"
      :title="dialogMode === 'create' ? '新增用户' : '编辑用户'"
      width="720px"
      destroy-on-close
      @closed="resetUserForm"
    >
      <el-form ref="userFormRef" class="user-form" :model="userForm" :rules="userRules" label-width="92px">
        <el-form-item label="账号" prop="username">
          <el-input v-model="userForm.username" placeholder="请输入账号" clearable />
        </el-form-item>
        <el-form-item label="密码" prop="password" v-if="dialogMode === 'create'">
          <el-input
            v-model="userForm.password"
            type="password"
            show-password
            :placeholder="dialogMode === 'create' ? '请输入密码' : '留空表示不修改密码'"
          />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword" v-if="dialogMode === 'create'">
          <el-input
            v-model="userForm.confirmPassword"
            type="password"
            show-password
            :placeholder="dialogMode === 'create' ? '请再次输入密码' : '填写密码时需要确认'"
          />
        </el-form-item>
        <el-form-item label="姓名" prop="real_name">
          <el-input v-model="userForm.real_name" placeholder="请输入真实姓名" clearable />
        </el-form-item>
        <el-form-item label="手机号" prop="phone">
          <el-input v-model="userForm.phone" placeholder="请输入手机号" clearable />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="userForm.email" placeholder="请输入邮箱" clearable />
        </el-form-item>
        <el-form-item label="性别" prop="gender">
          <el-select v-model="userForm.gender" placeholder="请选择性别">
            <el-option v-for="item in genderOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用状态" prop="is_active">
          <el-switch v-model="userForm.is_active" active-text="启用" inactive-text="停用" />
        </el-form-item>
        <el-form-item label="超级用户" prop="is_superuser">
          <el-switch v-model="userForm.is_superuser" active-text="是" inactive-text="否" />
        </el-form-item>
        <el-form-item label="备注" prop="remark" class="user-form__wide">
          <el-input
            v-model="userForm.remark"
            type="textarea"
            :rows="3"
            placeholder="请输入备注"
            maxlength="200"
            show-word-limit
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="closeUserDialog">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="submitUser">保存</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<style scoped lang="scss">
.user-page {
  min-height: 100%;
}

.user-toolbar {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
  padding: 16px;
  margin-bottom: 16px;
  background: #ffffff;
  border: 1px solid #e5eaf3;
  border-radius: 8px;
}

.user-search {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 0;

  :deep(.el-form-item) {
    margin-bottom: 0;
  }
}

.user-table {
  width: 100%;
  border-radius: 8px;

  :deep(.el-table__header th) {
    color: #344256;
    font-weight: 700;
    background: #f8fafc;
  }
}

.user-pagination {
  display: flex;
  justify-content: flex-end;
  padding: 14px 0 0;
}

.user-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 18px;

  :deep(.el-select) {
    width: 100%;
  }
}

.user-form__wide {
  grid-column: 1 / -1;
}

@media (max-width: 720px) {
  .user-toolbar {
    flex-direction: column;
  }

  .user-toolbar > .el-button {
    width: 100%;
  }

  .user-pagination {
    justify-content: flex-start;
    overflow-x: auto;
  }

  .user-form {
    grid-template-columns: 1fr;
  }
}
</style>
