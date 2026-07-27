<!--
 * 待开发通用占位模板
 *
 * 用于功能尚未实现的后台页面，展示统一的"开发中"提示。
 * 支持自定义标题、描述以及在占位区域下方插入额外内容。
 *
 * @component ToBeDeveloped
 * @prop {string} [title='功能开发中'] - 大标题文本
 * @prop {string} [description='该功能正在紧张开发中，敬请期待...'] - 描述文本
 * @slot default - 占位区域下方的额外内容区域
 -->
<script setup>
/**
 * @property {string} title - 页面主标题，默认"功能开发中"
 * @property {string} description - 页面描述文案，默认"该功能正在紧张开发中，敬请期待..."
 */
defineProps({
  title: {
    type: String,
    default: '功能开发中',
  },
  description: {
    type: String,
    default: '该功能正在紧张开发中，敬请期待...',
  },
})
</script>

<template>
  <section class="tbd-page">
    <div class="tbd-card">
      <div class="tbd-icon">
        <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="8" y="12" width="64" height="56" rx="8" stroke="#c0c4cc" stroke-width="2" fill="#f8fafc" />
          <line x1="20" y1="28" x2="60" y2="28" stroke="#e5eaf3" stroke-width="2" stroke-linecap="round" />
          <line x1="20" y1="38" x2="52" y2="38" stroke="#e5eaf3" stroke-width="2" stroke-linecap="round" />
          <line x1="20" y1="48" x2="44" y2="48" stroke="#e5eaf3" stroke-width="2" stroke-linecap="round" />
          <rect x="28" y="52" width="8" height="8" rx="2" fill="#409eff" opacity="0.3" />
          <rect x="40" y="52" width="8" height="8" rx="2" fill="#409eff" opacity="0.3" />
          <rect x="52" y="52" width="8" height="8" rx="2" fill="#409eff" opacity="0.3" />
          <circle cx="56" cy="20" r="10" fill="#e6a23c" opacity="0.9" />
          <text
            x="56"
            y="24"
            text-anchor="middle"
            fill="#ffffff"
            font-size="12"
            font-weight="700"
            font-family="Arial, sans-serif"
          >
            !
          </text>
        </svg>
      </div>

      <h2 class="tbd-title">{{ title }}</h2>

      <p class="tbd-desc">{{ description }}</p>

      <slot />
    </div>
  </section>
</template>

<style scoped lang="scss">
.tbd-page {
  display: flex;
  justify-content: center;
  padding: 32px 16px;

  @media (max-width: 720px) {
    min-height: calc(100vh - 48px - 32px);
    padding: 24px 12px;
  }
}

.tbd-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 460px;
  width: 100%;
  padding: 48px 32px;
  text-align: center;
  background: #ffffff;
  border: 1px solid #e5eaf3;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
}

.tbd-icon {
  margin-bottom: 20px;
  line-height: 0; /* 防止 SVG 下方多余间隙 */
}

.tbd-title {
  margin: 0 0 10px;
  font-size: 20px;
  font-weight: 700;
  color: #344256;
}

.tbd-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: #909399;
}
</style>
