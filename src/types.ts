// 类型定义

export interface FlomoMemo {
  content: string;
  created_at?: string;
  tags?: string[];
  url?: string;
}

export interface FlomoSyncSettings {
  flomoAPI: string;
  importFolder: string;
  defaultTag: string;
  includeSource: boolean;
  flomoPhone: string;
  flomoPassword: string;
}

export interface ImportResult {
  total: number;
  imported: number;
  skipped: number;
  failed: number;
}
