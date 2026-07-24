# Repository Guidelines

## 代码规范

- 生成的所有函数、类和复杂逻辑必须包含详细的中文注释。
- 注释应说明代码的功能、参数含义及返回值。

## 项目结构与模块组织

这是一个 Vue 3 + Vite 前端项目，应用代码位于 `src/`。`src/main.js` 负责应用初始化、插件注册和全局配置。路由放在 `src/router/`，Pinia 状态管理放在 `src/store/`，可复用组件放在 `src/components/`，页面级视图放在 `src/views/`。接口封装按业务模块放在 `src/api/`，通用工具放在 `src/utils/`，全局样式和静态资源放在 `src/assets/`。`public/` 用于运行时公开文件，例如 `public/settings.js`。

## 构建、测试与开发命令

在仓库根目录执行以下命令：

```bash
npm install
npm run dev
npm run build
npm run preview
```

`npm run dev` 会在 `8123` 端口启动 Vite，并自动打开浏览器。`npm run build` 会生成生产包到 `dist/`。`npm run preview` 用于本地预览已构建的产物。

## 代码风格与命名规范

使用 ES Modules 和 Vue 3 单文件组件。新增 Vue 组件优先使用 `<script setup>`。JavaScript、Vue 和 SCSS 统一使用两个空格缩进。页面目录按功能命名，例如 `src/views/config/user/`；接口模块按业务域组织，例如 `src/api/login/index.js`。从 `src` 导入模块时优先使用已配置的 `@` 别名，例如 `@/utils/request`。

## 测试规范

当前项目尚未配置测试框架。涉及行为风险的改动，应在引入测试框架时补充聚焦的单元测试，推荐使用与 Vite 兼容的 Vitest。在测试体系完善前，至少执行 `npm run build`，并在浏览器中进行必要的手动验证。测试文件建议靠近被测代码，命名格式可使用 `ComponentName.spec.js`。

## 提交与合并请求规范

当前工作区没有可读取的 Git 提交历史，因此建议使用清晰的 Conventional Commits 风格，例如 `feat: add user table` 或 `fix: handle login error`。提交合并请求时，应包含简短变更说明、验证步骤、相关 issue 链接；涉及 UI 改动时请附截图。

## 安全与配置提示

不要提交密钥或敏感信息。开发代理地址来自 `public/settings.js` 中的 `window.APP_SETTINGS.VITE_LOCAL_TEST`，本地后端地址变化时修改该值。以 `/axios` 开头的请求会由 Vite 代理转发，并在转发前移除 `/axios` 前缀。
