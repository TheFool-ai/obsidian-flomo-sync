#!/usr/bin/env node

// 独立的导入脚本 - 直接从 Flomo 主页获取数据

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function importFromFlomo() {
  const phone = process.env.FLOMO_PHONE;
  const password = process.env.FLOMO_PASSWORD;
  const vaultPath = process.env.OBSIDIAN_VAULT;
  const importFolder = process.env.IMPORT_FOLDER || '00-Inbox/flomo';
  const dateRange = process.env.DATE_RANGE || 'all'; // 'all', '7days', 'today'

  if (!phone || !password) {
    throw new Error('缺少 Flomo 登录信息，请在设置中配置手机号和密码');
  }

  console.log('开始从 Flomo 导入...');
  console.log('手机号:', phone);
  console.log('目标文件夹:', importFolder);
  console.log('日期范围:', dateRange);

  // 计算日期过滤条件
  let dateFilter = null;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);

  if (dateRange === 'today') {
    dateFilter = new Date(todayStart);
    console.log('过滤条件：今天之后');
  } else if (dateRange === '7days') {
    const sevenDaysAgo = new Date(todayStart);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    dateFilter = sevenDaysAgo;
    console.log('过滤条件：7天之后（', sevenDaysAgo.toISOString(), '）');
  } else {
    console.log('过滤条件：不过滤（所有笔记）');
  }

  // 启动浏览器
  const browser = await chromium.launch({
    headless: false,
    slowMo: 100,
  });

  try {
    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. 直接访问 Flomo 主页
    console.log('正在访问 Flomo 主页...');
    await page.goto('https://v.flomoapp.com/mine', { waitUntil: 'networkidle' });
    console.log('页面加载完成');

    // 2. 等待页面加载
    await page.waitForTimeout(2000);

    // 3. 检查是否需要登录
    const currentUrl = page.url();
    console.log('当前页面:', currentUrl);

    if (currentUrl.includes('/login') || currentUrl.includes('flomoapp.com/login')) {
      console.log('检测到需要登录，开始自动登录...');

      // 尝试找到手机号输入框
      const phoneSelectors = [
        'input[placeholder*="手机"]',
        'input[placeholder*="号码"]',
        'input[type="tel"]',
        'input[name="phone"]',
        'input[class*="phone"]',
        'input[class*="input"]',
      ];

      let phoneInput = null;
      for (const selector of phoneSelectors) {
        phoneInput = await page.$(selector);
        if (phoneInput) {
          console.log(`找到手机输入框: ${selector}`);
          break;
        }
      }

      if (!phoneInput) {
        // 列出所有输入框
        const allInputs = await page.$$('input');
        console.log(`页面共有 ${allInputs.length} 个输入框，使用第一个作为手机号输入框`);
        if (allInputs.length > 0) {
          phoneInput = allInputs[0];
        } else {
          throw new Error('无法找到手机号输入框');
        }
      }

      // 填写手机号
      console.log('填写手机号:', phone);
      await phoneInput.fill(phone);
      await page.waitForTimeout(500);

      // 查找密码框
      let passwordInput = await page.$('input[type="password"]');
      if (!passwordInput) {
        const allInputs = await page.$$('input');
        console.log(`使用第二个输入框作为密码框`);
        if (allInputs.length > 1) {
          passwordInput = allInputs[1];
        } else {
          throw new Error('无法找到密码输入框');
        }
      }

      // 填写密码
      console.log('填写密码');
      await passwordInput.fill(password);
      await page.waitForTimeout(500);

      // 查找并点击登录按钮
      const buttonSelectors = [
        'button[type="submit"]',
        'button:has-text("登录")',
        'button:has-text("登陆")',
        'button',
      ];

      let loginButton = null;
      for (const selector of buttonSelectors) {
        loginButton = await page.$(selector);
        if (loginButton) {
          console.log(`找到登录按钮: ${selector}`);
          break;
        }
      }

      if (!loginButton) {
        throw new Error('无法找到登录按钮');
      }

      // 点击登录
      console.log('点击登录按钮...');
      await loginButton.click();

      // 等待登录完成
      console.log('等待登录完成...');
      await page.waitForURL('**/mine', { timeout: 15000 });
      console.log('登录成功！');
    }

    // 4. 尝试多种方式获取 memos
    console.log('正在获取 memos 数据...');
    let memos = [];

    // 方式1: 尝试从页面 HTML 中提取 JSON 数据
    const pageContent = await page.content();

    // 查找页面中的 JSON 数据（通常在 script 标签中）
    const jsonMatches = pageContent.match(/<script[^>]*>([\s\S]*?)<\/script>/gi) || [];

    for (const match of jsonMatches) {
      try {
        // 移除 script 标签
        const scriptContent = match.replace(/<\/?script[^>]*>/gi, '').trim();

        if (scriptContent.includes('memo') || scriptContent.includes('data')) {
          // 尝试解析 JSON
          const jsonMatch = scriptContent.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
          if (jsonMatch) {
            const data = JSON.parse(jsonMatch[0]);
            if (Array.isArray(data) || (data.memos && Array.isArray(data.memos))) {
              memos = Array.isArray(data) ? data : data.memos;
              console.log(`从页面 JSON 中找到 ${memos.length} 条 memos`);
              break;
            }
          }
        }
      } catch (e) {
        // 继续尝试下一个
      }
    }

    // 方式2: 尝试从 API 端点获取真正的用户笔记
    console.log('正在从 API 获取你的笔记...');

    // 用于存储所有获取到的 memo
    let allMemosMap = new Map(); // 使用 Map 自动去重，key 为 slug

    // 监听网络请求
    page.on('response', async (response) => {
      const url = response.url();

      // 只监听用户笔记相关的 API
      if ((url.includes('/api/v1/memo/') || url.includes('latest_updated_desc') || url.includes('memo/updated')) && !url.includes('templates') && !url.includes('insight')) {
        try {
          const contentType = response.headers()['content-type'];
          if (contentType && contentType.includes('application/json')) {
            const data = await response.json();

            let newMemos = [];
            if (Array.isArray(data)) {
              newMemos = data;
            } else if (data.data && Array.isArray(data.data)) {
              newMemos = data.data;
            } else if (data.memos && Array.isArray(data.memos)) {
              newMemos = data.memos;
            } else if (data.list && Array.isArray(data.list)) {
              newMemos = data.list;
            }

            // 过滤出真正的用户笔记（有 content 字段且未删除）
            let validMemos = newMemos.filter(m =>
              m &&
              m.content &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0 &&
              !m.deleted_at  // 只导入未删除的笔记
            );

            // 应用日期过滤
            if (dateFilter && validMemos.length > 0) {
              const beforeCount = validMemos.length;
              validMemos = validMemos.filter(m => {
                const createdAt = new Date(m.created_at);
                return createdAt >= dateFilter;
              });
              console.log(`日期过滤：${beforeCount} 条 → ${validMemos.length} 条`);
            }

            if (validMemos.length > 0) {
              // 使用 Map 去重，key 为 slug（唯一标识）
              validMemos.forEach(memo => {
                if (memo.slug) {
                  allMemosMap.set(memo.slug, memo);
                }
              });

              console.log(`从 API 获取到 ${validMemos.length} 条有效笔记，累计去重后共 ${allMemosMap.size} 条`);
            }
          }
        } catch (e) {
          // 忽略解析错误
        }
      }
    });

    // 滚动页面触发数据加载
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
    });

    // 等待所有 API 响应
    await page.waitForTimeout(5000);

    // 转换回数组
    memos = Array.from(allMemosMap.values());
    console.log(`总共获取到 ${memos.length} 条去重后的笔记`);

    // 按时间排序（最新的在前）
    memos.sort((a, b) => {
      const timeA = new Date(a.created_at || 0).getTime();
      const timeB = new Date(b.created_at || 0).getTime();
      return timeB - timeA;
    });

    // 方式3: 尝试访问导出页面并点击导出按钮
    if (memos.length === 0) {
      console.log('尝试访问导出页面...');
      await page.goto('https://v.flomoapp.com/mine?source=export', { waitUntil: 'networkidle' });
      await page.waitForTimeout(3000);

      // 查找页面中所有的按钮
      const allButtons = await page.$$('button');
      console.log(`页面共有 ${allButtons.length} 个按钮`);

      // 找到包含"导出"文字的按钮（优先使用第二个，可能是主要的导出按钮）
      let exportButtons = [];
      for (let i = 0; i < allButtons.length; i++) {
        const button = allButtons[i];
        try {
          const text = await button.textContent();
          if (text && text.includes('导出')) {
            exportButtons.push({ button, index: i, text: text.trim() });
          }
        } catch (e) {
          // 继续尝试
        }
      }

      console.log(`找到 ${exportButtons.length} 个导出按钮`);

      if (exportButtons.length > 0) {
        // 使用第二个"导出"按钮（通常是主要的导出按钮）
        const exportButton = exportButtons.length > 1 ? exportButtons[1].button : exportButtons[0].button;
        console.log(`点击导出按钮: "${exportButtons.length > 1 ? exportButtons[1].text : exportButtons[0].text}"`);

        await exportButton.click();
        console.log('等待数据生成...');
        await page.waitForTimeout(5000);

        // 尝试从 textarea 获取导出的数据
        const textarea = await page.$('textarea');
        if (textarea) {
          const text = await textarea.inputValue();
          console.log('从 textarea 获取导出数据，长度:', text.length);

          if (text && text.length > 0) {
            memos = parseMemos(text);
            console.log(`解析到 ${memos.length} 条 memos`);
          }
        }

        // 如果 textarea 为空，尝试从 pre 获取
        if (memos.length === 0) {
          const pre = await page.$('pre');
          if (pre) {
            const text = await pre.textContent();
            console.log('从 pre 获取导出数据，长度:', text ? text.length : 0);

            if (text && text.length > 0) {
              memos = parseMemos(text);
              console.log(`解析到 ${memos.length} 条 memos`);
            }
          }
        }
      } else {
        console.log('未找到包含"导出"文字的按钮');
        // 列出所有按钮的文本，方便调试
        for (let i = 0; i < Math.min(allButtons.length, 10); i++) {
          try {
            const text = await allButtons[i].textContent();
            console.log(`按钮 ${i}: "${text ? text.trim() : '(empty)'}"`);
          } catch (e) {
            // 忽略
          }
        }
      }
    }

    // 方式4: 从页面元素中提取（最后的尝试）
    if (memos.length === 0) {
      console.log('尝试从页面元素中提取...');

      memos = await page.evaluate(() => {
        const results = [];

        // 尝试找到所有 memo 卡片
        const memoElements = document.querySelectorAll('[class*="memo"], [class*="card"], [class*="item"]');

        memoElements.forEach((el, index) => {
          const text = el.textContent?.trim();
          if (text && text.length > 0 && text.length < 1000) {
            results.push({
              content: text,
              created_at: new Date().toISOString(),
            });
          }
        });

        return results;
      });

      console.log(`从页面元素提取到 ${memos.length} 条内容`);
    }

    if (memos.length === 0) {
      // 保存页面截图用于调试
      await page.screenshot({ path: '/tmp/flomo-mine.png', fullPage: true });
      console.log('未找到任何 memos，已保存页面截图到 /tmp/flomo-mine.png');

      throw new Error('无法从 Flomo 获取数据，请确保已登录');
    }

    console.log(`总共获取到 ${memos.length} 条笔记`);

    if (memos.length === 0) {
      throw new Error('未找到任何笔记，请确保 Flomo 账号中有笔记');
    }

    // 5. 保存到 Obsidian
    const targetDir = path.join(vaultPath, importFolder);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
      console.log(`创建目标文件夹: ${targetDir}`);
    }

    let imported = 0;
    let skipped = 0;

    console.log('开始导入笔记到 Obsidian...');
    for (let i = 0; i < memos.length; i++) {
      const memo = memos[i];
      const filename = generateFilename(memo);
      const filepath = path.join(targetDir, filename);

      // 检查文件是否已存在
      if (fs.existsSync(filepath)) {
        skipped++;
        if (skipped <= 5) {
          console.log(`✓ 已存在，跳过: ${filename}`);
        }
        continue;
      }

      // 创建文件
      const markdown = convertToMarkdown(memo);
      fs.writeFileSync(filepath, markdown, 'utf8');
      imported++;

      // 显示进度（每10条显示一次）
      if (imported % 10 === 0 || i === memos.length - 1) {
        console.log(`进度: ${i + 1}/${memos.length}，已导入 ${imported} 条，跳过 ${skipped} 条`);
      }
    }

    if (skipped > 5) {
      console.log(`...还有 ${skipped - 5} 条已存在，已跳过`);
    }

    console.log(`✅ 导入完成！共导入 ${imported} 条新笔记，跳过 ${skipped} 条已存在的笔记`);

    // 输出 JSON 结果
    console.log(JSON.stringify({
      success: true,
      count: imported,
      total: memos.length,
    }));

  } finally {
    await browser.close();
  }
}

function parseMemos(data) {
  const memos = [];

  try {
    // 尝试解析 JSON
    if (data.trim().startsWith('[') || data.trim().startsWith('{')) {
      const json = JSON.parse(data);
      return Array.isArray(json) ? json : [json];
    }

    // 尝试按行解析
    const lines = data.split('\n').filter(line => line.trim());
    for (const line of lines) {
      memos.push({
        content: line,
        created_at: new Date().toISOString(),
      });
    }
  } catch (error) {
    console.error('解析数据失败:', error);
  }

  return memos;
}

function generateFilename(memo) {
  // 使用时间戳和 slug 生成唯一文件名
  const date = memo.created_at ? new Date(memo.created_at) : new Date();

  // 格式：YYYY-MM-DD-HHMMSS-slug.md
  const dateStr = date.toISOString()
    .replace(/T/, '-')
    .replace(/:/g, '')
    .substring(0, 19)
    .replace(/\.\d+Z/, '');

  const slug = memo.slug || Math.random().toString(36).substring(7);

  return `${dateStr}-${slug}.md`;
}

function convertToMarkdown(memo) {
  // 处理 content 中的 HTML 标签
  let content = memo.content || '';

  // 移除 HTML 标签但保留内容结构
  content = content
    .replace(/<p>/g, '')
    .replace(/<\/p>/g, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?div>/gi, '\n')
    .replace(/<[^>]+>/g, '') // 移除其他所有 HTML 标签
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .join('\n');

  // 生成标题（使用内容的前30个字符）
  const title = content.substring(0, 30).replace(/\n/g, ' ').trim();
  const displayTitle = title || '无标题笔记';

  // 构建前置属性
  let markdown = `---\n`;
  markdown += `title: "${displayTitle}"\n`;
  markdown += `created_at: ${memo.created_at || ''}\n`;
  markdown += `source: flomo\n`;
  markdown += `slug: ${memo.slug || ''}\n`;

  if (memo.tags && Array.isArray(memo.tags) && memo.tags.length > 0) {
    markdown += `tags: [${memo.tags.map(t => `"${t}"`).join(', ')}]\n`;
  }

  markdown += `---\n\n`;
  markdown += `${content}\n`;

  // 添加元数据
  if (memo.created_at) {
    const date = new Date(memo.created_at);
    markdown += `\n---\n\n**创建时间**: ${date.toLocaleString('zh-CN')}\n`;
  }

  if (memo.updated_at && memo.updated_at !== memo.created_at) {
    const date = new Date(memo.updated_at);
    markdown += `**更新时间**: ${date.toLocaleString('zh-CN')}\n`;
  }

  if (memo.source) {
    markdown += `**来源**: ${memo.source}\n`;
  }

  return markdown;
}

// 执行导入
importFromFlomo().catch(error => {
  console.error('导入失败:', error);
  console.log(JSON.stringify({
    success: false,
    error: error.message,
  }));
  process.exit(1);
});
