import { marked } from 'marked'
import DOMPurify from 'dompurify'

// 启用 GFM 语法并将单换行视为换行，适合展示大模型返回的 Markdown 文本。
marked.setOptions({
  gfm: true,
  breaks: true,
})

/**
 * 将 Markdown 文本渲染为安全的 HTML。
 * @param {string} content 大模型返回的原始 Markdown 内容。
 * @returns {string} 经过 DOMPurify 清洗后可用于 v-html 的 HTML 字符串。
 */
export const renderMarkdown = (content = '') => {
  const html = String(marked.parse(content || ''))
  return DOMPurify.sanitize(html)
}