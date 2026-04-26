// 设置面板

import { PluginSettingTab, Setting } from 'obsidian';
import { FlomoSyncPlugin } from '../../main';

export class FlomoSyncSettingTab extends PluginSettingTab {
  plugin: FlomoSyncPlugin;

  constructor(app: any, plugin: FlomoSyncPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h2', { text: 'Flomo 双向同步' });

    // 说明信息
    const infoDiv = containerEl.createEl('div', {
      cls: 'flomo-sync-info',
    });
    infoDiv.innerHTML = `
      <p>📱 <strong>从 Flomo 导入</strong>：自动登录并导入所有笔记</p>
      <p>📤 <strong>发送到 Flomo</strong>：同步文件或选中文本到 Flomo</p>
      <hr>
    `;

    // 登录设置
    containerEl.createEl('h3', { text: '登录设置（用于导入）' });

    // Flomo 手机号
    new Setting(containerEl)
      .setName('Flomo 手机号')
      .setDesc('用于登录 Flomo 获取数据')
      .addText(text => text
        .setPlaceholder('13800138000')
        .setValue(this.plugin.settings.flomoPhone)
        .onChange(async (value) => {
          this.plugin.settings.flomoPhone = value;
          await this.plugin.saveSettings();
        })
      );

    // Flomo 密码
    new Setting(containerEl)
      .setName('Flomo 密码')
      .setDesc('用于登录 Flomo 获取数据')
      .addText(text => text
        .setPlaceholder('••••••••')
        .setValue(this.plugin.settings.flomoPassword)
        .onChange(async (value) => {
          this.plugin.settings.flomoPassword = value;
          await this.plugin.saveSettings();
        })
      );

    // 导入文件夹
    new Setting(containerEl)
      .setName('导入文件夹')
      .setDesc('从 Flomo 导入的笔记存放的文件夹')
      .addText(text => text
        .setPlaceholder('00-Inbox/flomo')
        .setValue(this.plugin.settings.importFolder)
        .onChange(async (value) => {
          this.plugin.settings.importFolder = value;
          await this.plugin.saveSettings();
        })
      );

    containerEl.createEl('h3', { text: '导出设置（用于发送）' });

    // Flomo Webhook API
    new Setting(containerEl)
      .setName('Flomo Webhook API')
      .setDesc('用于发送内容到 Flomo（在 Flomo → 设置 → API 获取）')
      .addText(text => text
        .setPlaceholder('https://flomoapp.com/iwh/XXX/')
        .setValue(this.plugin.settings.flomoAPI)
        .onChange(async (value) => {
          this.plugin.settings.flomoAPI = value;
          await this.plugin.saveSettings();
        })
      );

    // 默认标签
    new Setting(containerEl)
      .setName('默认标签')
      .setDesc('发送到 Flomo 时自动添加的标签')
      .addText(text => text
        .setPlaceholder('#obsidian')
        .setValue(this.plugin.settings.defaultTag)
        .onChange(async (value) => {
          this.plugin.settings.defaultTag = value;
          await this.plugin.saveSettings();
        })
      );

    // 包含来源信息
    new Setting(containerEl)
      .setName('包含来源信息')
      .setDesc('同步文件到 Flomo 时，是否包含文件路径')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.includeSource)
        .onChange(async (value) => {
          this.plugin.settings.includeSource = value;
          await this.plugin.saveSettings();
        })
      );

    containerEl.createEl('hr');

    // 测试 API 和导入按钮
    const buttonContainer = containerEl.createEl('div', {
      cls: 'flomo-sync-buttons',
    });

    // 测试 API 按钮
    new Setting(buttonContainer)
      .setName('测试 Webhook API')
      .addButton(button => {
        button.setButtonText('🧪 测试')
          .setClass('mod-cta')
          .onClick(async () => {
            button.setButtonText('⏳ 测试中...');
            button.setDisabled(true);

            const success = await testFlomoAPI(this.plugin.settings.flomoAPI);
            if (success) {
              button.setButtonText('✅ API 可用');
            } else {
              button.setButtonText('❌ API 不可用');
            }

            setTimeout(() => {
              button.setDisabled(false);
              button.setButtonText('🧪 测试');
            }, 3000);
          });
      });

    // 导入按钮
    const importButton = buttonContainer.createEl('button', {
      text: '📥 立即从 Flomo 导入',
      cls: 'mod-cta',
    });
    importButton.onclick = async () => {
      importButton.textContent = '⏳ 正在导入...';
      importButton.disabled = true;

      try {
        const count = await this.plugin.importFromFlomo();
        importButton.textContent = `✅ 导入完成 (${count} 条)`;

        setTimeout(() => {
          importButton.textContent = '📥 立即从 Flomo 导入';
          importButton.disabled = false;
        }, 3000);
      } catch (error: any) {
        importButton.textContent = '❌ 导入失败';
        importButton.disabled = false;
      }
    };
  }
}

async function testFlomoAPI(apiUrl: string): Promise<boolean> {
  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        content: 'Flomo Sync API 测试',
      }),
    });

    return response.ok;
  } catch {
    return false;
  }
}
