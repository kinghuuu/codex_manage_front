window.APP_SETTINGS = {
  VITE_LOCAL_TEST: "http://127.0.0.1:8010", // 本地后端测试地址

  DIFY_TARGET: "http://192.168.111.101:55080", // Dify API 服务器地址
  DIFY_BASE_URL: "/dify/v1", // Dify API 基础路径，开发环境由 Vite 代理转发

  CHATFLOW_OPTIONS: [
    { key: "API_KEY_ZSWDZS", label: "知识问答助手" },
    { key: "API_KEY_HHCS", label: "会话测试" },
  ],

  API_KEY_ZSWDZS: "app-U3pE0elWBne1BDChYsKmqPVY", // Dify 知识问答助手
  API_KEY_HHCS: "app-JPd01vCRaJOskAXKQcc8Yx2w", // Dify 会话测试
}
