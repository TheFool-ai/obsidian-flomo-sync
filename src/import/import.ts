// Flomo → Obsidian 导入功能（使用独立脚本）

import { App, Notice } from 'obsidian';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export async function importFromFlomo(app: App, settings: any, dateRange: 'all' | '7days' | 'today' = 'all'): Promise<number> {
  console.log('=== 开始从 Flomo 导入 ===');
  console.log('日期范围:', dateRange);

  const notice = new Notice('🔄 正在从 Flomo 导入...', 10000);

  try {
    // 调用独立的 Node.js 脚本来执行导入
    const pluginDir = '/Users/wtc/TheFool/the-fool-aranca/.obsidian/plugins/flomo-sync';
    const scriptPath = `${pluginDir}/scripts/import-from-flomo.js`;
    const nodePath = '/usr/local/bin/node';

    const { stdout, stderr } = await execAsync(`"${nodePath}" "${scriptPath}"`, {
      env: {
        ...process.env,
        FLOMO_PHONE: settings.flomoPhone,
        FLOMO_PASSWORD: settings.flomoPassword,
        OBSIDIAN_VAULT: '/Users/wtc/TheFool/the-fool-aranca',
        IMPORT_FOLDER: settings.importFolder,
        DATE_RANGE: dateRange, // 传递日期范围参数
      },
      timeout: 60000,
    });

    console.log('导入脚本输出:', stdout);
    if (stderr) console.error('导入脚本错误:', stderr);

    // 使用正则表达式从输出中提取 JSON
    const jsonMatch = stdout.match(/\{[^{}]*"success"[^{}]*\}/);
    if (!jsonMatch) {
      throw new Error('无法从输出中找到 JSON 结果');
    }

    const jsonString = jsonMatch[0];
    console.log('提取的 JSON:', jsonString);

    // 解析返回的结果
    const result = JSON.parse(jsonString);
    notice.setMessage(`✅ 导入成功！共导入 ${result.count} 条 memo`);

    return result.count;

  } catch (error: any) {
    console.error('导入失败:', error);
    notice.setMessage(`❌ 导入失败: ${error.message}`);
    throw error;
  }
}
