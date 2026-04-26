// Obsidian → Flomo 导出功能

import { App, Editor, Notice } from 'obsidian';

export async function exportCurrentFileToFlomo(
  app: App,
  settings: any
): Promise<void> {
  console.log('=== Flomo Sync: 开始同步文件 ===');

  const activeFile = app.workspace.getActiveFile();
  if (!activeFile) {
    console.error('❌ 没有打开的文件');
    new Notice('❌ 没有打开的文件');
    return;
  }

  console.log('当前文件:', activeFile.path);
  const notice = new Notice('🔄 正在同步到 Flomo...', 5000);

  try {
    const content = await app.vault.read(activeFile);
    console.log('文件内容长度:', content.length);

    await sendToFlomoAPI(
      settings.flomoAPI,
      content,
      activeFile.path,
      settings
    );

    console.log('✅ 同步成功');
    notice.setMessage('✅ 同步成功！');
  } catch (error: any) {
    console.error('❌ 同步失败:', error);
    notice.setMessage(`❌ 同步失败: ${error.message}`);
  }
}

export async function exportSelectionToFlomo(
  editor: Editor,
  settings: any
): Promise<void> {
  const selection = editor.getSelection();
  if (!selection) {
    new Notice('❌ 没有选中文本');
    return;
  }

  const notice = new Notice('🔄 正在发送到 Flomo...', 5000);

  try {
    await sendToFlomoAPI(
      settings.flomoAPI,
      selection,
      null,
      settings
    );

    notice.setMessage('✅ 发送成功！');
  } catch (error: any) {
    notice.setMessage(`❌ 发送失败: ${error.message}`);
  }
}

async function sendToFlomoAPI(
  apiUrl: string,
  content: string,
  sourcePath: string | null,
  settings: any
): Promise<void> {
  console.log('API URL:', apiUrl);

  // 构建发送内容
  let sendContent = content;

  // 添加来源信息
  if (sourcePath && settings.includeSource) {
    const sourceInfo = `来源: ${sourcePath}\n`;
    sendContent = `${sourceInfo}${content}`;
  }

  console.log('发送内容（前100字符）:', sendContent.substring(0, 100));

  // 发送到 Flomo
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      content: sendContent,
    }),
  });

  console.log('API 响应状态:', response.status, response.statusText);

  if (!response.ok) {
    throw new Error(`Flomo API 调用失败: ${response.statusText}`);
  }
}
