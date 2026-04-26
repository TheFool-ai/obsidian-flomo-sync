// Flomo Sync Plugin - 主入口

import { Plugin, Notice } from 'obsidian';
import { importFromFlomo as performFlomoImport } from './src/import/import';
import { exportCurrentFileToFlomo, exportSelectionToFlomo } from './src/export/export';
import { FlomoSyncSettingTab } from './src/ui/settings';

interface FlomoSyncSettings {
  flomoAPI: string;
  importFolder: string;
  defaultTag: string;
  includeSource: boolean;
  flomoPhone: string;
  flomoPassword: string;
}

const DEFAULT_SETTINGS: FlomoSyncSettings = {
  flomoAPI: "",
  importFolder: "00-Inbox/flomo",
  defaultTag: "#obsidian",
  includeSource: true,
  flomoPhone: "",
  flomoPassword: "",
};

export default class FlomoSyncPlugin extends Plugin {
  settings: FlomoSyncSettings;

  async onload() {
    console.log('=== Flomo Sync Plugin 加载 ===');
    await this.loadSettings();

    // 命令1：从 Flomo 导入所有内容
    console.log('注册命令：从 Flomo 导入所有内容');
    this.addCommand({
      id: 'import-from-flomo',
      name: '从 Flomo 导入所有内容',
      callback: async () => {
        console.log('=== 命令被调用：从 Flomo 导入所有内容 ===');
        await this.importFromFlomo('all');
      }
    });

    // 命令1.5：从 Flomo 导入最近7天
    console.log('注册命令：从 Flomo 导入最近7天');
    this.addCommand({
      id: 'import-from-flomo-7days',
      name: '从 Flomo 导入最近7天',
      callback: async () => {
        console.log('=== 命令被调用：从 Flomo 导入最近7天 ===');
        await this.importFromFlomo('7days');
      }
    });

    // 命令1.6：从 Flomo 导入今天
    console.log('注册命令：从 Flomo 导入今天');
    this.addCommand({
      id: 'import-from-flomo-today',
      name: '从 Flomo 导入今天',
      callback: async () => {
        console.log('=== 命令被调用：从 Flomo 导入今天 ===');
        await this.importFromFlomo('today');
      }
    });

    // 命令2：同步当前文件到 Flomo
    console.log('注册命令：同步当前文件到 Flomo');
    this.addCommand({
      id: 'sync-current-file-to-flomo',
      name: '同步当前文件到 Flomo',
      callback: async () => {
        const activeFile = this.app.workspace.getActiveFile();
        if (!activeFile) {
          new Notice('❌ 请先打开一个文件');
          return;
        }
        await exportCurrentFileToFlomo(this.app, this.settings);
      }
    });

    // 命令3：同步选中文本到 Flomo
    console.log('注册命令：同步选中文本到 Flomo');
    this.addCommand({
      id: 'sync-selection-to-flomo',
      name: '同步选中文本到 Flomo',
      editorCallback: async (editor, view) => {
        const selection = editor.getSelection();
        if (!selection) {
          new Notice('❌ 请先选中要发送的文本');
          return;
        }
        await exportSelectionToFlomo(editor, this.settings);
      }
    });

    // 添加设置面板
    this.addSettingTab(new FlomoSyncSettingTab(this.app, this));

    console.log('=== Flomo Sync Plugin 加载完成 ===');
  }

  async importFromFlomo(dateRange: 'all' | '7days' | 'today' = 'all'): Promise<number> {
    // 显示开始通知
    const rangeText = dateRange === 'all' ? '所有内容' : dateRange === '7days' ? '最近7天' : '今天';
    new Notice(`🔄 正在从 Flomo 导入${rangeText}...（后台运行中）`, 3000);

    // 异步执行导入，不阻塞
    performFlomoImport(this.app, this.settings, dateRange)
      .then((count) => {
        new Notice(`✅ 导入成功！共导入 ${count} 条笔记`, 5000);
      })
      .catch((error: any) => {
        new Notice(`❌ 导入失败: ${error.message}`, 5000);
      });

    // 立即返回，不等待完成
    return 0;
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}
