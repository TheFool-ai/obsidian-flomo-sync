# Flomo Sync Plugin for Obsidian

双向同步 Obsidian 和 Flomo 浮墨笔记的 Obsidian 插件。

## 功能特性

### 📥 从 Flomo 导入
- **一键导入**：自动登录 Flomo 并导入所有笔记
- **按日期导入**：支持导入所有、最近7天、或今天的笔记
- **智能过滤**：自动过滤已删除的笔记
- **自动去重**：基于 slug 唯一标识，避免重复导入
- **异步执行**：导入在后台运行，不阻塞 Obsidian 使用
- **Markdown 格式**：自动转换为 Obsidian 格式，包含 YAML 前置属性

### 📤 发送到 Flomo
- **同步文件**：将当前文件内容发送到 Flomo
- **同步选区**：将选中的文本发送到 Flomo
- **包含来源**：可选包含文件路径信息

## 安装

### 手动安装

1. 下载最新版本的 `main.js`、`manifest.json`、`styles.css`
2. 将文件放入你的 Obsidian vault 的 `.obsidian/plugins/flomo-sync/` 目录
3. 在 Obsidian 设置中启用插件

### 从源码安装

1. 克隆仓库：`git clone https://github.com/wtc/flomo-sync-plugin.git`
2. 进入目录：`cd flomo-sync-plugin`
3. 安装依赖：`npm install`
4. 构建：`npm run build`
5. 将生成的 `main.js` 复制到 Obsidian 插件目录

## 使用方法

### 配置插件

在 Obsidian 设置 → Flomo 双向同步 中配置：

**导入设置：**
- Flomo 手机号：你的 Flomo 登录手机号
- Flomo 密码：你的 Flomo 登录密码
- 导入文件夹：导入笔记存放位置（默认：00-Inbox/flomo）

**导出设置：**
- Flomo Webhook API：在 Flomo → 设置 → API 获取
- 默认标签：发送到 Flomo 时自动添加的标签
- 包含来源信息：是否包含文件路径

### 命令列表

| 命令 | 快捷键 | 说明 |
|------|--------|------|
| 从 Flomo 导入所有内容 | | 导入所有未删除的笔记 |
| 从 Flomo 导入最近7天 | | 只导入最近 7 天的笔记 |
| 从 Flomo 导入今天 | | 只导入今天的笔记 |
| 同步当前文件到 Flomo | Cmd+Shift+S | 将当前文件发送到 Flomo |
| 同步选中文本到 Flomo | Cmd+Shift+E | 将选中文本发送到 Flomo |

### 导入工作流程

1. 配置手机号和密码
2. 点击"从 Flomo 导入"命令
3. 等待 15-30 秒（可以在后台继续使用 Obsidian）
4. 导入完成后会显示通知
5. 导入的笔记保存在 `00-Inbox/flomo/` 文件夹

## 开发

### 技术栈

- TypeScript
- Playwright（浏览器自动化）
- esbuild（打包构建）
- Obsidian API

### 开发命令

```bash
# 安装依赖
npm install

# 开发模式构建（带 source map）
npm run dev

# 生产模式构建
npm run build
```

### 项目结构

```
flomo-sync-plugin/
├── src/
│   ├── api/          # API 封装
│   ├── import/       # Flomo → Obsidian
│   ├── export/       # Obsidian → Flomo
│   ├── ui/           # 设置界面
│   └── types.ts      # 类型定义
├── scripts/
│   └── import-from-flomo.js  # 导入脚本
├── main.ts              # 插件主入口
├── manifest.json        # 插件清单
├── styles.css           # 样式文件
└── esbuild.config.mjs   # 构建配置
```

## 注意事项

- 登录信息只存储在本地，不会上传
- 导入过程使用 Playwright 自动化浏览器
- 建议定期在 Flomo 中导出备份
- 首次导入会获取所有笔记，后续会自动跳过已导入的笔记

## 许可证

MIT License

## 作者

wtc

## 致谢

- Flomo - 提供优秀的笔记服务
- Obsidian - 提供强大的知识管理工具
