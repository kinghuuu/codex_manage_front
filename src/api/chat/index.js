/**
 * Dify 会话接口封装
 *
 * 该模块负责读取 public/settings.js 中的 Chatflow API Key，
 * 并封装 Dify 的会话列表、历史消息、删除会话和流式对话请求。
 */

/**
 * 获取运行时配置对象。
 * @returns {object} public/settings.js 中挂载的 APP_SETTINGS 配置。
 */
const getSettings = () => {
  return window.APP_SETTINGS || {}
}

/**
 * 获取 Dify API 基础地址。
 * @returns {string} API 基础地址，默认使用 Vite 代理路径 /dify/v1。
 */
export const getDifyBaseUrl = () => {
  return getSettings().DIFY_BASE_URL || '/dify/v1'
}

/**
 * 从 APP_SETTINGS 中自动收集所有 Chatflow API Key。
 *
 * 配置中所有以 API_KEY_ 开头的字段都会被识别为一个 Chatflow，
 * 并优先使用 CHATFLOW_OPTIONS 中的展示名称，未配置时回退为字段后缀。
 * @returns {Array<object>} Chatflow 列表，每项包含 key、apiKey 和 label。
 */
export const getChatflowOptions = () => {
  const settings = getSettings()
  const labelConfigs = Array.isArray(settings.CHATFLOW_OPTIONS) ? settings.CHATFLOW_OPTIONS : []

  return Object.entries(settings)
    .filter(([key, value]) => /^API_KEY_/.test(key) && value)
    .map(([key, apiKey]) => {
      const labelConfig = labelConfigs.find((item) => item.key === key || item.apiKey === apiKey)

      return {
        key,
        apiKey,
        label: labelConfig?.label || key.replace(/^API_KEY_/, ''),
      }
    })
}

/**
 * 将请求参数对象转换为 URL 查询字符串。
 * @param {object} params 查询参数对象，空字符串和 null/undefined 会被忽略。
 * @returns {string} 可拼接在 URL 后的查询字符串。
 */
const buildQueryString = (params = {}) => {
  const query = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, String(value))
    }
  })

  const queryString = query.toString()
  return queryString ? `?${queryString}` : ''
}

/**
 * 从 Dify 非 2xx 响应中提取可展示的错误信息。
 * @param {Response} response fetch 返回的 Response 对象。
 * @returns {Promise<Error>} 包含后端错误文案的 Error 对象。
 */
const parseResponseError = async (response) => {
  let message = `Dify 请求失败（HTTP ${response.status}）`

  try {
    const text = await response.text()
    if (text) {
      try {
        const data = JSON.parse(text)
        message = data.message || data.error || data.msg || message
      } catch {
        message = text.slice(0, 200) || message
      }
    }
  } catch {
    // 读取响应体失败时保留默认错误文案
  }

  return new Error(message)
}

/**
 * 获取指定 Chatflow 下的会话列表。
 * @param {object} params 请求参数。
 * @param {string} params.apiKey Chatflow 的 Dify API Key。
 * @param {string} params.user 当前用户标识。
 * @param {number} params.limit 单次拉取的会话数量。
 * @param {string} params.lastId 分页游标，传空表示第一页。
 * @returns {Promise<object>} Dify 会话列表响应，包含 data 和 has_more 等字段。
 */
export const getConversationsApi = async ({ apiKey, user, limit = 50, lastId = '' }) => {
  const query = buildQueryString({
    user,
    limit,
    last_id: lastId,
    sort_by: '-updated_at',
  })
  const response = await fetch(`${getDifyBaseUrl()}/conversations${query}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  })

  if (!response.ok) {
    throw await parseResponseError(response)
  }

  return response.json()
}

/**
 * 获取指定会话的历史消息。
 * @param {object} params 请求参数。
 * @param {string} params.apiKey Chatflow 的 Dify API Key。
 * @param {string} params.user 当前用户标识。
 * @param {string} params.conversationId 会话 ID。
 * @param {number} params.limit 单次拉取的历史消息数量。
 * @returns {Promise<object>} Dify 消息列表响应，包含 data 数组。
 */
export const getMessagesApi = async ({ apiKey, user, conversationId, limit = 100 }) => {
  const query = buildQueryString({
    user,
    conversation_id: conversationId,
    limit,
  })
  const response = await fetch(`${getDifyBaseUrl()}/messages${query}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  })

  if (!response.ok) {
    throw await parseResponseError(response)
  }

  return response.json()
}

/**
 * 删除 Dify 中的指定会话。
 * @param {object} params 请求参数。
 * @param {string} params.apiKey Chatflow 的 Dify API Key。
 * @param {string} params.user 当前用户标识。
 * @param {string} params.conversationId 需要删除的会话 ID。
 * @returns {Promise<object>} Dify 删除接口响应，通常为空对象。
 */
export const deleteConversationApi = async ({ apiKey, user, conversationId }) => {
  const query = buildQueryString({ user })
  const response = await fetch(
    `${getDifyBaseUrl()}/conversations/${encodeURIComponent(conversationId)}${query}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user }),
    },
  )

  if (!response.ok) {
    throw await parseResponseError(response)
  }

  if (response.status === 204) {
    return {}
  }

  return response.json()
}

/**
 * 发起 Dify 流式会话请求，并逐条回调服务端事件。
 * @param {object} params 请求参数。
 * @param {string} params.apiKey Chatflow 的 Dify API Key。
 * @param {string} params.query 用户输入的问题。
 * @param {string} params.user 当前用户标识。
 * @param {string} params.conversationId 会话 ID，首次提问时传空字符串。
 * @param {AbortSignal} params.signal 用于停止流式请求的 AbortSignal。
 * @param {Function} params.onEvent 收到 Dify 事件后的回调函数。
 * @returns {Promise<void>} 流结束后不返回业务数据。
 */
export const streamChatMessage = async ({
  apiKey,
  query,
  user,
  conversationId = '',
  signal,
  onEvent,
}) => {
  const response = await fetch(`${getDifyBaseUrl()}/chat-messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      inputs: {},
      query,
      response_mode: 'streaming',
      conversation_id: conversationId,
      user,
    }),
    signal,
  })

  if (!response.ok) {
    throw await parseResponseError(response)
  }

  if (!response.body) {
    const data = await response.json()
    onEvent(data)
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      const trimmedLine = line.trim()
      if (!trimmedLine.startsWith('data:')) continue

      const payload = trimmedLine.slice(5).trim()
      if (!payload) continue

      let event
      try {
        event = JSON.parse(payload)
      } catch {
        continue
      }

      onEvent(event)
    }
  }
}
