<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh, Search, View } from '@element-plus/icons-vue'
import { getNewsCategoriesApi, getNewsDetailApi, getNewsListApi } from '@/api/newsCenter/news'

const tableLoading = ref(false)

/** 新闻分类下拉列表数据 */
const categories = ref([])

const queryForm = reactive({
  category_id: 1,
})

const pageInfo = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
})

const tableData = ref([])

/** 详情弹窗是否可见 */
const detailDialogVisible = ref(false)

/** 详情数据加载中 */
const detailLoading = ref(false)

/** 当前查看的新闻详情对象 */
const detailData = ref(null)

/** 详情中展示的相关新闻列表（最多 5 条） */
const relatedNews = ref([])

/**
 * 从接口响应中提取实际业务数据，兼容 data 包裹或直接返回的情况。
 * @param {object|Array} response 接口返回值
 * @returns {object|Array} 提取后的业务数据
 */
const pickPayload = (response) => {
  if (!response || typeof response !== 'object') return response
  if (response.data !== undefined) return response.data
  return response
}

/**
 * 判断接口响应是否表示业务成功。
 * @param {object} response 接口返回值
 * @returns {boolean} true 表示业务成功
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
 * @param {object} response 接口返回值
 * @param {string} fallback 未读取到后端提示时使用的默认文案
 * @returns {string} 可展示给用户的错误信息
 */
const getErrorMessage = (response, fallback) => {
  return response?.message || response?.msg || response?.detail || response?.error || fallback
}

/**
 * 将接口列表响应统一转换成表格数组。
 * @param {object|Array} response 列表接口返回值
 * @returns {Array} 可直接绑定到 el-table 的数组
 */
const normalizeList = (response) => {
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
 * @param {object|Array} response 列表接口返回值
 * @param {Array} list 当前页列表
 * @returns {number} 分页总数
 */
const normalizeTotal = (response, list) => {
  const payload = pickPayload(response)
  const total = payload?.total ?? payload?.count ?? response?.total ?? response?.count
  return Number.isFinite(Number(total)) ? Number(total) : list.length
}

/**
 * 格式化日期时间字段，空值展示占位符。
 * @param {string|number|Date} value 日期时间值
 * @returns {string} 可读的日期时间文本
 */
const formatDateTime = (value) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('zh-CN', { hour12: false })
}

/**
 * 根据分类 ID 获取分类名称。
 * @param {number|string} id 分类 ID
 * @returns {string} 分类名称，未找到时返回占位符
 */
const getCategoryName = (id) => {
  if (!id && id !== 0) return '-'
  const target = categories.value.find((item) => {
    const itemId = item.id ?? item.category_id ?? item.value
    return String(itemId) === String(id)
  })
  return target?.name || target?.label || target?.category_name || String(id)
}

/**
 * 从新闻行对象中读取新闻 ID，兼容不同后端字段命名。
 * @param {object} row 新闻表格行数据
 * @returns {number|string} 新闻主键；未读取到时返回空字符串
 */
const getNewsId = (row) => {
  return row?.news_id ?? row?.newsId ?? row?.id ?? row?._id ?? ''
}

/**
 * 打开新闻详情弹窗，请求详情接口并填充数据。
 * @param {object} row 新闻表格行数据
 * @returns {Promise<void>}
 */
const openDetailDialog = async (row) => {
  const newsId = getNewsId(row)
  if (!newsId) {
    ElMessage.warning('未读取到新闻 ID，无法查看详情')
    return
  }

  detailDialogVisible.value = true
  detailLoading.value = true
  detailData.value = null
  relatedNews.value = []

  try {
    const response = await getNewsDetailApi({ news_id: newsId })
    if (!isBusinessSuccess(response)) {
      ElMessage.warning(getErrorMessage(response, '获取新闻详情失败'))
      return
    }

    const payload = pickPayload(response)
    const detail = payload?.detail || payload?.data || payload?.news || payload

    if (detail && typeof detail === 'object') {
      detailData.value = detail
    } else {
      detailData.value = payload
    }

    // 提取关联新闻列表，兼容多种后端字段命名
    const relate = payload?.related_news ?? payload?.relatedNews ?? payload?.relate ?? detailData.value?.related_news ?? detailData.value?.relatedNews ?? []
    relatedNews.value = Array.isArray(relate) ? relate.slice(0, 5) : []
  } catch {
    ElMessage.warning('新闻详情加载失败')
  } finally {
    detailLoading.value = false
  }
}

/**
 * 关闭新闻详情弹窗，清理数据。
 * @returns {void}
 */
const closeDetailDialog = () => {
  detailDialogVisible.value = false
  detailData.value = null
  relatedNews.value = []
}

/**
 * 加载新闻分类下拉数据。
 * @returns {Promise<void>}
 */
const loadCategories = async () => {
  try {
    const response = await getNewsCategoriesApi()
    if (!isBusinessSuccess(response)) {
      ElMessage.warning(getErrorMessage(response, '获取新闻分类失败'))
      return
    }
    const payload = pickPayload(response)
    categories.value = Array.isArray(payload) ? payload : []
  } catch {
    ElMessage.warning('新闻分类加载失败')
  }
}

/**
 * 组装新闻列表查询参数。
 * @returns {object} 传给列表接口的查询参数
 */
const buildQueryParams = () => {
  return {
    page: pageInfo.page,
    page_size: pageInfo.pageSize,
    category_id: queryForm.category_id,
  }
}

/**
 * 请求新闻列表并刷新表格数据。
 * @returns {Promise<void>}
 */
const loadNewsList = async () => {
  tableLoading.value = true
  try {
    const response = await getNewsListApi(buildQueryParams())
    if (!isBusinessSuccess(response)) {
      ElMessage.warning(getErrorMessage(response, '获取新闻列表失败'))
      return
    }
    const list = normalizeList(response)
    tableData.value = list
    pageInfo.total = normalizeTotal(response, list)
  } finally {
    tableLoading.value = false
  }
}

/**
 * 切换分类查询，重置到第一页。
 * @returns {void}
 */
const handleSearch = () => {
  pageInfo.page = 1
  loadNewsList()
}

/**
 * 重置分类为默认值并重新查询。
 * @returns {void}
 */
const resetQuery = () => {
  queryForm.category_id = 1
  pageInfo.page = 1
  loadNewsList()
}

/**
 * 处理每页条数变化，返回第一页重新加载。
 * @param {number} size 新的每页条数
 * @returns {void}
 */
const handleSizeChange = (size) => {
  pageInfo.pageSize = size
  pageInfo.page = 1
  loadNewsList()
}

/**
 * 处理页码变化并重新加载数据。
 * @param {number} page 新的页码
 * @returns {void}
 */
const handlePageChange = (page) => {
  pageInfo.page = page
  loadNewsList()
}

onMounted(() => {
  loadCategories()
  loadNewsList()
})
</script>

<template>
  <section class="news-page">
    <div class="news-toolbar">
      <el-form class="news-search" :model="queryForm" inline @submit.prevent>
        <el-form-item label="新闻分类">
          <el-select
            v-model="queryForm.category_id"
            placeholder="请选择分类"
            style="width: 180px"
            clearable
            @change="handleSearch"
          >
            <el-option
              v-for="item in categories"
              :key="item.id ?? item.category_id ?? item.value"
              :label="item.name ?? item.label ?? item.category_name"
              :value="item.id ?? item.category_id ?? item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <el-table v-loading="tableLoading" class="news-table" :data="tableData" border>
      <el-table-column prop="title" label="标题" min-width="240" show-overflow-tooltip />
      <el-table-column label="分类" width="130" align="center">
        <template #default="{ row }">
          {{ getCategoryName(row.category_id ?? row.categoryId ?? row.category) }}
        </template>
      </el-table-column>
      <el-table-column prop="author" label="作者" width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.author || '-' }}</template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="92" align="center">
        <template #default="{ row }">
          <el-tag
            :type="row.status === 1 || row.status === 'published' ? 'success' : 'info'"
            size="small"
          >
            {{ row.status_label || (row.status === 1 || row.status === 'published' ? '已发布' : '草稿') }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="发布时间" min-width="170">
        <template #default="{ row }">
          {{ formatDateTime(row.publish_time ?? row.publishTime ?? row.created_at ?? row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="120" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link :icon="View" @click="openDetailDialog(row)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="news-pagination">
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
  </section>

  <!-- 新闻详情弹窗 -->
  <el-dialog
    v-model="detailDialogVisible"
    title="新闻详情"
    width="820px"
    destroy-on-close
    @closed="closeDetailDialog"
  >
    <div v-loading="detailLoading" class="detail-body">
      <template v-if="detailData">
        <!-- 元信息区 -->
        <el-descriptions
          class="detail-meta"
          :column="2"
          border
          size="small"
        >
          <el-descriptions-item label="标题" :span="2">
            {{ detailData.title || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="分类">
            {{ getCategoryName(detailData.category_id ?? detailData.categoryId ?? detailData.category) }}
          </el-descriptions-item>
          <el-descriptions-item label="作者">
            {{ detailData.author || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag
              :type="detailData.status === 1 || detailData.status === 'published' ? 'success' : 'info'"
              size="small"
            >
              {{ detailData.status_label || (detailData.status === 1 || detailData.status === 'published' ? '已发布' : '草稿') }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="发布时间">
            {{ formatDateTime(detailData.publish_time ?? detailData.publishTime ?? detailData.created_at ?? detailData.createdAt) }}
          </el-descriptions-item>
        </el-descriptions>

        <!-- 正文区 -->
        <div class="detail-section">
          <h4 class="detail-section__title">正文内容</h4>
          <div
            class="detail-content"
            v-html="detailData.content || detailData.body || detailData.text || '-'"
          />
        </div>

        <!-- 相关新闻区 -->
        <div v-if="relatedNews.length > 0" class="detail-section">
          <h4 class="detail-section__title">相关新闻</h4>
          <el-table :data="relatedNews" class="detail-related-table" border size="small">
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column prop="title" label="标题" min-width="200" show-overflow-tooltip />
            <el-table-column label="发布时间" width="170">
              <template #default="{ row }">
                {{ formatDateTime(row.publish_time ?? row.publishTime ?? row.created_at ?? row.createdAt) }}
              </template>
            </el-table-column>
          </el-table>
        </div>
      </template>

      <el-empty v-else description="暂无数据" />
    </div>
  </el-dialog>
</template>

<style scoped lang="scss">
.news-page {
  min-height: 100%;
}

.news-toolbar {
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

.news-search {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 0;

  :deep(.el-form-item) {
    margin-bottom: 0;
  }
}

.news-table {
  width: 100%;
  border-radius: 8px;

  :deep(.el-table__header th) {
    color: #344256;
    font-weight: 700;
    background: #f8fafc;
  }
}

.news-pagination {
  display: flex;
  justify-content: flex-end;
  padding: 14px 0 0;
}

.detail-body {
  min-height: 120px;
}

.detail-meta {
  margin-bottom: 20px;
}

.detail-section {
  margin-bottom: 20px;
}

.detail-section__title {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 700;
  color: #344256;
}

.detail-content {
  padding: 14px;
  line-height: 1.8;
  background: #f8fafc;
  border: 1px solid #e5eaf3;
  border-radius: 6px;
  white-space: pre-wrap;
  word-break: break-word;
}

.detail-related-table {
  width: 100%;

  :deep(.el-table__header th) {
    color: #344256;
    font-weight: 700;
    background: #f8fafc;
  }
}

@media (max-width: 720px) {
  .news-toolbar {
    flex-direction: column;
  }

  .news-pagination {
    justify-content: flex-start;
    overflow-x: auto;
  }
}
</style>
