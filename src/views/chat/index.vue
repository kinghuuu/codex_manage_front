<!--
 * 大模型会话页面
 *
 * 页面参考千问聊天工作台布局，左侧展示 Dify 历史会话，右侧展示对话消息。
 * 会话请求使用 Dify 流式接口，历史会话和删除会话也直接调用 Dify API。
 -->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ChatDotRound,
  Delete,
  Document,
  MagicStick,
  Plus,
  Refresh,
  Search,
  Promotion,
  VideoPause,
} from '@element-plus/icons-vue'
import {
  deleteConversationApi,
  getChatflowOptions,
  getConversationsApi,
  getMessagesApi,
  streamChatMessage,
} from '@/api/chat'
import { getUserInfo } from '@/utils/storage/userInfo'
import { renderMarkdown } from '@/utils/markdown'

// 当前登录用户信息，用户 ID 作为 Dify 的 user 参数隔离不同用户的会话。
const currentUser = computed(() => {
  try {
    const raw = getUserInfo()
    const info = raw ? JSON.parse(raw) : {}
    const id = info.id || info.userId || info.username || 'default-user'
    const name = info.real_name || info.username || info.name || '用户'

    return {
      id: String(id),
      name,
      avatarText: String(name).slice(0, 1).toUpperCase(),
    }
  } catch {
    return {
      id: 'default-user',
      name: '用户',
      avatarText: 'U',
    }
  }
})

// Chatflow 选项和当前选中项，选项全部来自 public/settings.js。
const chatflowOptions = ref(getChatflowOptions())
const activeFlowKey = ref(localStorage.getItem('difyActiveFlow') || chatflowOptions.value[0]?.key || '')
const activeFlow = computed(() => chatflowOptions.value.find((item) => item.key === activeFlowKey.value) || null)


const conversations = ref([])
const conversationsLoading = ref(false)
const hasMoreConversations = ref(false)
const conversationsLastId = ref('')
const conversationSearch = ref('')
const activeConversationId = ref('')
const activeConversation = computed(
  () => conversations.value.find((item) => item.id === activeConversationId.value) || null,
)
const filteredConversations = computed(() => {
  const keyword = conversationSearch.value.trim().toLowerCase()

  if (!keyword) return conversations.value

  return conversations.value.filter((item) => {
    return item.name?.toLowerCase().includes(keyword) || item.id?.toLowerCase().includes(keyword)
  })
})

const messages = ref([])
const messagesLoading = ref(false)
const inputText = ref('')
const sending = ref(false)
const streamAbortController = ref(null)
const messagesRef = ref(null)
const messagesEndRef = ref(null)
const inputRef = ref(null)
const nearBottom = ref(true)

/**
 * 从 Dify 元数据中提取可展示的引用来源。
 * @param {object} metadata Dify 返回的 metadata 对象。
 * @returns {Array<object>} 来源列表，每项包含 id、name、content 和 score。
 */
const normalizeSources = (metadata) => {
  const resources = metadata?.retriever_resources || metadata?.sources || []
  if (!Array.isArray(resources)) return []

  return resources.map((item, index) => ({
    id: item.segment_id || item.document_id || `${index}-${item.position || index}`,
    name: item.document_name || item.dataset_name || `来源 ${index + 1}`,
    content: item.content || '',
    score: item.score,
  }))
}

/**
 * 将 Dify 会话对象转换为页面列表项。
 * @param {object} item Dify conversations 接口返回的会话对象。
 * @returns {object} 页面会话列表项。
 */
const normalizeConversation = (item) => {
  return {
    id: item.id,
    name: item.name || '新对话',
    status: item.status || 'normal',
    updatedAt: item.updated_at || item.created_at || Date.now(),
  }
}

/**
 * 将 Dify 历史消息数组转换为聊天消息数组。
 *
 * Dify 的每条记录同时包含用户问题 query 和模型回答 answer，
 * 这里拆成相邻的两条消息，并保持历史顺序从旧到新。
 * @param {Array<object>} list Dify messages 接口返回的数据数组。
 * @returns {Array<object>} 可直接渲染的聊天消息列表。
 */
const buildHistoryMessages = (list = []) => {
  return list.flatMap((item) => {
    const createdAt = item.created_at || Date.now()
    const records = []

    if (item.query) {
      records.push({
        id: `${item.id}-query`,
        role: 'user',
        content: item.query,
        createdAt,
        sourcesVisible: false,
      })
    }

    if (item.answer) {
      records.push({
        id: `${item.id}-answer`,
        role: 'assistant',
        content: item.answer,
        createdAt,
        sources: normalizeSources(item.metadata),
        sourcesVisible: false,
        loading: false,
      })
    }

    return records
  })
}

/**
 * 将 Dify 会话列表响应转换为页面数组。
 * @param {object|Array} response Dify conversations 接口返回值。
 * @returns {Array<object>} 归一化后的会话列表。
 */
const normalizeConversations = (response) => {
  const list = Array.isArray(response) ? response : response?.data || []
  return list.map(normalizeConversation)
}

/**
 * 格式化会话时间，今天显示时分，今年显示月日，更早显示完整日期。
 * @param {string|number|Date} value 后端返回的时间值。
 * @returns {string} 页面可读的时间文本。
 */
const formatConversationTime = (value) => {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)

  const now = new Date()
  const sameYear = date.getFullYear() === now.getFullYear()
  const sameDay = date.toDateString() === now.toDateString()

  if (sameDay) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
  }

  if (sameYear) {
    return date.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })
  }

  return date.toLocaleDateString('zh-CN')
}

/**
 * 自动滚动聊天区域到底部。
 * @param {boolean} force 是否忽略用户手动上翻状态强制滚动。
 * @returns {Promise<void>} 滚动完成后不返回业务数据。
 */
const scrollToBottom = async (force = false) => {
  await nextTick()

  const el = messagesRef.value
  if (!el) return

  if (force || nearBottom.value) {
    el.scrollTop = el.scrollHeight
  }
}

/**
 * 监听聊天区域滚动，判断用户是否停留在消息底部附近。
 * @returns {void} 该函数只更新 nearBottom 状态。
 */
const handleMessagesScroll = () => {
  const el = messagesRef.value
  if (!el) return

  nearBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < 120
}

/**
 * 加载当前 Chatflow 下的历史会话。
 * @param {boolean} append 是否使用分页游标追加下一页会话。
 * @returns {Promise<void>} 加载完成后不返回业务数据。
 */
const loadConversations = async (append = false) => {
  const flow = activeFlow.value
  if (!flow?.apiKey) return

  conversationsLoading.value = true
  try {
    const response = await getConversationsApi({
      apiKey: flow.apiKey,
      user: currentUser.value.id,
      limit: 50,
      lastId: append ? conversationsLastId.value : '',
    })
    const list = normalizeConversations(response)

    hasMoreConversations.value = Boolean(response?.has_more)
    conversationsLastId.value = list.length ? list[list.length - 1].id : append ? conversationsLastId.value : ''
    conversations.value = append ? [...conversations.value, ...list] : list
  } catch (error) {
    if (!append) conversations.value = []
    ElMessage.warning(error.message || '历史会话加载失败')
  } finally {
    conversationsLoading.value = false
  }
}

/**
 * 加载指定会话的历史消息。
 * @param {string} conversationId 需要加载的会话 ID。
 * @returns {Promise<void>} 加载完成后不返回业务数据。
 */
const loadMessages = async (conversationId) => {
  const flow = activeFlow.value
  if (!flow?.apiKey || !conversationId) return

  messagesLoading.value = true
  try {
    const response = await getMessagesApi({
      apiKey: flow.apiKey,
      user: currentUser.value.id,
      conversationId,
      limit: 100,
    })

    messages.value = buildHistoryMessages(response?.data || [])
    await scrollToBottom(true)
  } catch (error) {
    ElMessage.warning(error.message || '历史消息加载失败')
  } finally {
    messagesLoading.value = false
  }
}

/**
 * 打开历史会话并加载其中消息。
 * @param {object} conversation 会话列表项。
 * @returns {Promise<void>} 打开完成后不返回业务数据。
 */
const openConversation = async (conversation) => {
  if (!conversation?.id) return

  if (sending.value) {
    streamAbortController.value?.abort()
  }

  activeConversationId.value = conversation.id
  messages.value = []
  nearBottom.value = true
  await loadMessages(conversation.id)
}

/**
 * 新建会话，清空当前消息并聚焦输入框。
 * @returns {void} 该函数只更新页面状态。
 */
const newConversation = () => {
  if (sending.value) {
    streamAbortController.value?.abort()
  }

  activeConversationId.value = ''
  messages.value = []
  inputText.value = ''
  nearBottom.value = true
  nextTick(() => inputRef.value?.focus())
}

/**
 * 切换 Chatflow 后重置会话状态并加载新应用的会话列表。
 * @returns {Promise<void>} 切换完成后不返回业务数据。
 */
const handleFlowChange = async () => {
  if (sending.value) {
    streamAbortController.value?.abort()
  }

  localStorage.setItem('difyActiveFlow', activeFlowKey.value)
  activeConversationId.value = ''
  messages.value = []
  conversations.value = []
  conversationsLastId.value = ''
  hasMoreConversations.value = false
  await loadConversations()
}

/**
 * 加载下一页历史会话。
 * @returns {void} 该函数会触发分页请求，不直接返回数据。
 */
const loadMoreConversations = () => {
  if (!hasMoreConversations.value || conversationsLoading.value) return
  loadConversations(true)
}

/**
 * 删除指定会话，删除后同步清理当前页面状态。
 * @param {object} conversation 需要删除的会话列表项。
 * @returns {Promise<void>} 删除完成后不返回业务数据。
 */
const deleteConversation = async (conversation) => {
  const flow = activeFlow.value
  if (!conversation?.id || !flow?.apiKey) return

  try {
    await ElMessageBox.confirm(`确定删除会话「${conversation.name || conversation.id}」吗？`, '删除会话', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }

  try {
    await deleteConversationApi({
      apiKey: flow.apiKey,
      user: currentUser.value.id,
      conversationId: conversation.id,
    })

    conversations.value = conversations.value.filter((item) => item.id !== conversation.id)
    if (activeConversationId.value === conversation.id) {
      activeConversationId.value = ''
      messages.value = []
    }

    ElMessage.success('会话已删除')
  } catch (error) {
    ElMessage.warning(error.message || '删除会话失败')
  }
}

/**
 * 停止当前正在进行的流式回答。
 * @returns {void} 该函数通过 AbortController 中断请求。
 */
const stopStream = () => {
  streamAbortController.value?.abort()
}

/**
 * 发送用户问题并消费 Dify 流式事件。
 *
 * 首次提问时 conversation_id 为空，Dify 会在流式事件中返回新会话 ID；
 * 收到 message 事件时增量追加回答，收到 message_end 事件时保存来源元数据。
 * @returns {Promise<void>} 请求结束后不返回业务数据。
 */
const sendMessage = async () => {
  const query = inputText.value.trim()
  const flow = activeFlow.value

  if (!query || sending.value) return
  if (!flow?.apiKey) {
    ElMessage.warning('请先选择可用的 Chatflow')
    return
  }

  const userMessage = {
    id: `user-${Date.now()}`,
    role: 'user',
    content: query,
    createdAt: Date.now(),
    sourcesVisible: false,
  }
  const assistantMessage = {
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    content: '',
    createdAt: Date.now(),
    sources: [],
    sourcesVisible: false,
    loading: true,
    error: false,
  }

  messages.value.push(userMessage, assistantMessage)
  inputText.value = ''
  sending.value = true
  await scrollToBottom(true)

  const controller = new AbortController()
  streamAbortController.value = controller
  let conversationId = activeConversationId.value || ''
  let metadata = null

  try {
    await streamChatMessage({
      apiKey: flow.apiKey,
      query,
      user: currentUser.value.id,
      conversationId,
      signal: controller.signal,
      onEvent: (event) => {
        if (event.conversation_id) {
          conversationId = event.conversation_id
        }
        if (event.event === 'message') {
          assistantMessage.content += event.answer || ''
        } else if (event.event === 'message_replace') {
          assistantMessage.content = event.answer || ''
        } else if (event.event === 'message_end') {
          metadata = event.metadata || null
        } else if (event.event === 'error') {
          throw new Error(event.message || event.msg || '模型请求失败')
        }
        scrollToBottom()
      },
    })

    assistantMessage.loading = false
    assistantMessage.content = assistantMessage.content.trim()
    assistantMessage.sources = normalizeSources(metadata)

    if (conversationId) {
      activeConversationId.value = conversationId
      const existing = conversations.value.find((item) => item.id === conversationId)

      if (existing) {
        existing.updatedAt = Date.now()
      } else {
        conversations.value.unshift({
          id: conversationId,
          name: query.slice(0, 24) || '新对话',
          status: 'normal',
          updatedAt: Date.now(),
        })
      }

      loadConversations()
    }
  } catch (error) {
    assistantMessage.loading = false

    if (error.name !== 'AbortError') {
      assistantMessage.content = assistantMessage.content || `请求失败：${error.message}`
      assistantMessage.error = true
      ElMessage.warning(error.message || '会话请求失败')
    }
  } finally {
    sending.value = false
    streamAbortController.value = null
    await scrollToBottom(true)
  }
}

onMounted(async () => {
  if (!chatflowOptions.value.length) {
    ElMessage.warning('未检测到 Dify Chatflow API Key，请在 public/settings.js 中配置')
    return
  }

  const savedKey = localStorage.getItem('difyActiveFlow')
  if (savedKey && chatflowOptions.value.some((item) => item.key === savedKey)) {
    activeFlowKey.value = savedKey
  } else {
    activeFlowKey.value = chatflowOptions.value[0].key
    localStorage.setItem('difyActiveFlow', activeFlowKey.value)
  }

  await loadConversations()
})


onBeforeUnmount(() => {
  streamAbortController.value?.abort()
})
</script>

<template>
  <section class="chat-page">
    <aside class="chat-sidebar">
      <button class="chat-new" type="button" @click="newConversation">
        <el-icon><Plus /></el-icon>
        <span>新建对话</span>
      </button>

      <div class="chat-sidebar__section">
        <div class="chat-sidebar__section-title">
          <span>最近对话</span>
          <el-tooltip content="刷新会话列表">
            <el-button text circle :icon="Refresh" :loading="conversationsLoading" @click="loadConversations(false)" />
          </el-tooltip>
        </div>

        <div class="chat-search">
          <el-input v-model="conversationSearch" placeholder="搜索会话" :prefix-icon="Search" clearable />
        </div>

        <div v-if="!filteredConversations.length" class="chat-sidebar__empty">
          {{ conversationsLoading ? '正在加载...' : '暂无会话' }}
        </div>

        <div v-else class="chat-conversations">
          <div
            v-for="conversation in filteredConversations"
            :key="conversation.id"
            class="chat-conversation"
            :class="{ 'is-active': conversation.id === activeConversationId }"
            role="button"
            tabindex="0"
            @click="openConversation(conversation)"
            @keydown.enter="openConversation(conversation)"
          >
            <div class="chat-conversation__main">
              <strong>{{ conversation.name }}</strong>
              <span>{{ formatConversationTime(conversation.updatedAt) }}</span>
            </div>
            <el-button
              class="chat-conversation__delete"
              text
              circle
              :icon="Delete"
              @click.stop="deleteConversation(conversation)"
            />
          </div>
        </div>

        <button
          v-if="hasMoreConversations && !conversationsLoading"
          class="chat-load-more"
          type="button"
          @click="loadMoreConversations"
        >
          加载更多
        </button>
      </div>

      <!-- <div class="chat-sidebar__footer">
        <div class="chat-avatar">{{ currentUser.avatarText }}</div>
        <div class="chat-sidebar__user">
          <strong>{{ currentUser.name }}</strong>
          <span>{{ currentUser.id }}</span>
        </div>
      </div> -->
    </aside>

    <main class="chat-main">
      <header class="chat-main__header">
        <div class="chat-header__left">
          <el-icon><MagicStick /></el-icon>
          <el-select
            v-model="activeFlowKey"
            class="chat-flow-select"
            :disabled="!chatflowOptions.length"
            @change="handleFlowChange"
          >
            <el-option v-for="flow in chatflowOptions" :key="flow.key" :label="flow.label" :value="flow.key" />
          </el-select>
        </div>

        <div class="chat-header__right">
          <span class="chat-conversation-title">{{ activeConversation?.name || '新对话' }}</span>
          <el-button
            v-if="activeConversationId"
            text
            type="danger"
            :icon="Delete"
            @click="deleteConversation({ id: activeConversationId, name: activeConversation?.name || '新对话' })"
          >
            删除会话
          </el-button>
        </div>
      </header>

      <section ref="messagesRef" v-loading="messagesLoading" class="chat-messages" @scroll="handleMessagesScroll">
        <div v-if="!messagesLoading && !messages.length" class="chat-welcome">
          <div class="chat-welcome__icon">
            <el-icon><ChatDotRound /></el-icon>
          </div>
          <h2>你好，{{ currentUser.name }}</h2>
          <p>今天想聊点什么？</p>
        </div>

        <div v-for="message in messages" :key="message.id" class="chat-message" :class="`is-${message.role}`">
          <template v-if="message.role === 'user'">
            <div class="chat-message__content user">{{ message.content }}</div>
          </template>

          <template v-else>
            <div class="chat-message__avatar assistant">
              <el-icon><MagicStick /></el-icon>
            </div>

            <div class="chat-message__body">
              <div class="chat-message__content assistant" :class="{ 'is-error': message.error }">
                <div v-if="message.loading && !message.content" class="chat-thinking">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
                <div v-else-if="message.content" class="markdown-body" v-html="renderMarkdown(message.content)" />
              </div>

              <div v-if="message.sources?.length" class="chat-sources">
                <button
                  class="chat-sources__trigger"
                  type="button"
                  @click="message.sourcesVisible = !message.sourcesVisible"
                >
                  {{ message.sources.length }} 篇来源
                  <el-icon><Document /></el-icon>
                </button>
                <div v-if="message.sourcesVisible" class="chat-sources__list">
                  <div v-for="source in message.sources" :key="source.id" class="chat-sources__item">
                    <span>{{ source.name }}</span>
                    <el-icon><Document /></el-icon>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </div>

        <div ref="messagesEndRef" class="chat-messages__end" />
      </section>

      <footer class="chat-composer">
        <div class="chat-composer__box">
          <el-input
            ref="inputRef"
            v-model="inputText"
            type="textarea"
            :rows="2"
            :autosize="{ minRows: 2, maxRows: 8 }"
            resize="none"
            placeholder="输入问题..."
            @keydown.enter.exact.prevent="sendMessage"
          />
          <div class="chat-composer__footer">
            <span v-if="sending" class="chat-composer__status">正在生成...</span>
            <span v-else class="chat-composer__status">{{ inputText.length }}/2000</span>
            <div class="chat-composer__actions">
              <el-button v-if="sending" type="danger" plain :icon="VideoPause" @click="stopStream">停止</el-button>
              <el-button v-else type="primary" :icon="Promotion" :disabled="!inputText.trim()" @click="sendMessage"
                >发送</el-button
              >
            </div>
          </div>
        </div>
      </footer>
    </main>
  </section>
</template>

<style scoped lang="scss">
.chat-page {
  display: grid;
  grid-template-columns: minmax(240px, 300px) minmax(0, 1fr);
  height: calc(100vh - 96px);
  min-height: 560px;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid #e5eaf3;
  border-radius: 8px;
  box-shadow: 0 10px 32px rgba(15, 23, 42, 0.06);
}

.chat-sidebar {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: #fbfcfe;
  border-right: 1px solid #e5eaf3;
}

.chat-new {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  height: 40px;
  margin: 14px 16px;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  background: #2563eb;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  box-shadow: 0 8px 18px rgba(37, 99, 235, 0.18);
  transition:
    background 0.2s ease,
    transform 0.2s ease;

  &:hover {
    background: #1d4ed8;
    transform: translateY(-1px);
  }
}

.chat-sidebar__section {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0 14px 12px;
}

.chat-sidebar__section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 38px;
  color: #475569;
  font-size: 13px;
  font-weight: 600;
}

.chat-search {
  margin-bottom: 10px;

  :deep(.el-input__wrapper) {
    background: #ffffff;
    border-radius: 8px;
    box-shadow: inset 0 0 0 1px #e2e8f0;
  }
}

.chat-conversations {
  flex: 1;
  min-height: 0;
  padding-right: 2px;
  overflow-y: auto;
  scrollbar-width: thin;
}

.chat-conversation {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  box-sizing: border-box;
  padding: 9px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    background 0.16s ease,
    box-shadow 0.16s ease;

  &:hover {
    background: #f1f5f9;
  }

  &.is-active {
    background: #eff6ff;
  }
}

.chat-conversation__main {
  flex: 1;
  min-width: 0;

  strong {
    display: block;
    overflow: hidden;
    color: #1f2937;
    font-size: 13px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    display: block;
    margin-top: 3px;
    color: #94a3b8;
    font-size: 12px;
  }
}

.chat-conversation__delete {
  opacity: 0;
  transition: opacity 0.15s ease;
}

.chat-conversation:hover .chat-conversation__delete,
.chat-conversation.is-active .chat-conversation__delete {
  opacity: 1;
}

.chat-load-more {
  width: 100%;
  height: 30px;
  margin-top: 8px;
  color: #2563eb;
  font-size: 12px;
  background: transparent;
  border: none;
  cursor: pointer;
}

.chat-sidebar__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 80px;
  color: #94a3b8;
  font-size: 13px;
}

.chat-sidebar__footer {
  display: flex;
  gap: 10px;
  align-items: center;
  height: 64px;
  padding: 0 16px;
  border-top: 1px solid #eef2f7;
}

.chat-avatar {
  display: flex;
  flex: 0 0 34px;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  background: #0ea5e9;
  border-radius: 8px;
}

.chat-sidebar__user {
  min-width: 0;

  strong {
    display: block;
    color: #1f2937;
    font-size: 13px;
  }

  span {
    display: block;
    overflow: hidden;
    margin-top: 2px;
    color: #94a3b8;
    font-size: 11px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.chat-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.chat-main__header {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  height: 64px;
  padding: 0 20px;
  border-bottom: 1px solid #e5eaf3;
}

.chat-header__left {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  color: #2563eb;

  > .el-icon {
    font-size: 18px;
  }
}

.chat-flow-select {
  width: 220px;
}

.chat-header__right {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
}

.chat-conversation-title {
  max-width: 340px;
  overflow: hidden;
  color: #475569;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-messages {
  position: relative;
  flex: 1;
  min-height: 0;
  padding: 22px 28px 18px;
  overflow-y: auto;
  background: linear-gradient(180deg, #fbfdff 0%, #f8fafc 100%);
}

.chat-welcome {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 260px;
  color: #64748b;
  text-align: center;

  h2 {
    margin: 0 0 8px;
    color: #1f2937;
    font-size: 20px;
    font-weight: 700;
  }

  p {
    margin: 0;
    color: #94a3b8;
    font-size: 14px;
  }
}

.chat-welcome__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin-bottom: 14px;
  color: #2563eb;
  font-size: 26px;
  background: #eff6ff;
  border: 1px solid #dbeafe;
  border-radius: 8px;
}

.chat-message {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  animation: chatMessageIn 0.2s ease;

  &.is-user {
    justify-content: flex-end;
  }
}

.chat-message__content {
  &.user {
    box-sizing: border-box;
    max-width: min(72%, 760px);
    padding: 11px 14px;
    color: #ffffff;
    line-height: 1.7;
    white-space: pre-wrap;
    word-break: break-word;
    background: #2563eb;
    border-radius: 8px 8px 4px 8px;
    box-shadow: 0 6px 16px rgba(37, 99, 235, 0.14);
  }

  &.assistant {
    min-width: 0;
    color: #1f2937;
    font-size: 14px;
    line-height: 1.75;
    word-break: break-word;

    &.is-error {
      color: #dc2626;
    }
  }
}

.chat-message__avatar {
  &.assistant {
    display: flex;
    flex: 0 0 34px;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    color: #ffffff;
    background: linear-gradient(135deg, #0ea5e9, #22c55e);
    border-radius: 8px;
  }
}

.chat-message__body {
  min-width: 0;
  max-width: calc(100% - 46px);
}

.chat-thinking {
  display: flex;
  gap: 5px;
  align-items: center;
  height: 22px;

  span {
    width: 7px;
    height: 7px;
    background: #2563eb;
    border-radius: 50%;
    animation: chatThinking 1.1s infinite ease-in-out;

    &:nth-child(2) {
      animation-delay: 0.15s;
    }

    &:nth-child(3) {
      animation-delay: 0.3s;
    }
  }
}

.chat-sources {
  margin-top: 10px;
}

.chat-sources__trigger {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  height: 28px;
  padding: 0 10px;
  color: #0f766e;
  font-size: 12px;
  background: #f0fdfa;
  border: 1px solid #ccfbf1;
  border-radius: 8px;
  cursor: pointer;
}

.chat-sources__list {
  display: grid;
  gap: 6px;
  max-width: 720px;
  margin-top: 8px;
  padding: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

.chat-sources__item {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding: 7px 8px;
  color: #334155;
  font-size: 12px;
  background: #ffffff;
  border: 1px solid #eef2f7;
  border-radius: 8px;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.chat-messages__end {
  height: 1px;
}

.chat-composer {
  padding: 12px 24px 18px;
  background: #ffffff;
  border-top: 1px solid #e5eaf3;
}

.chat-composer__box {
  padding: 10px 12px;
  background: #f9fbfe;
  border: 1px solid #dbe2ec;
  border-radius: 8px;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;

  &:focus-within {
    background: #ffffff;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
  }

  :deep(.el-textarea__inner) {
    padding: 0;
    color: #1f2937;
    font-size: 14px;
    line-height: 1.7;
    background: transparent;
    border: none;
    box-shadow: none;
  }
}

.chat-composer__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 34px;
  margin-top: 8px;
}

.chat-composer__status {
  color: #64748b;
  font-size: 12px;
}

.chat-composer__actions {
  display: flex;
  gap: 8px;
}

.markdown-body {
  overflow-wrap: break-word;

  p {
    margin: 0 0 10px;

    &:last-child {
      margin-bottom: 0;
    }
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin: 14px 0 8px;
    line-height: 1.35;
  }

  ul,
  ol {
    margin: 8px 0;
    padding-left: 22px;
  }

  li {
    margin: 4px 0;
  }

  code {
    padding: 2px 5px;
    color: #be185d;
    font-size: 13px;
    background: #f1f5f9;
    border-radius: 4px;
  }

  pre {
    padding: 12px;
    margin: 10px 0;
    overflow-x: auto;
    background: #0f172a;
    border-radius: 8px;

    code {
      padding: 0;
      color: #e2e8f0;
      background: transparent;
    }
  }

  blockquote {
    padding: 8px 12px;
    margin: 10px 0;
    color: #475569;
    background: #f1f5f9;
    border-left: 3px solid #2563eb;
    border-radius: 0 6px 6px 0;
  }

  table {
    width: 100%;
    margin: 10px 0;
    font-size: 13px;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 7px 10px;
    border: 1px solid #e2e8f0;
  }

  th {
    background: #f8fafc;
  }

  a {
    color: #2563eb;
  }
}

@keyframes chatMessageIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes chatThinking {
  0%,
  80%,
  100% {
    opacity: 0.35;
    transform: scale(0.86);
  }

  40% {
    opacity: 1;
    transform: scale(1);
  }
}

@media (max-width: 1024px) {
  .chat-flow-select {
    width: 180px;
  }

  .chat-main__header {
    padding: 0 14px;
  }

  .chat-messages {
    padding: 18px 16px;
  }

  .chat-composer {
    padding: 10px 14px 14px;
  }
}

@media (max-width: 760px) {
  .chat-page {
    grid-template-columns: 210px minmax(0, 1fr);
  }

  .chat-sidebar__footer {
    padding: 0 10px;
  }

  .chat-new {
    margin-right: 10px;
    margin-left: 10px;
  }

  .chat-sidebar__section {
    padding-right: 8px;
    padding-left: 8px;
  }

  .chat-conversation-title {
    display: none;
  }
}
</style>
