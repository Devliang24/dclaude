import type { AssertionResult } from './types';

export function formatDateTime(value?: string | null): string {
  if (!value) {
    return '-';
  }
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value));
}

export function summarizeAssertions(results: AssertionResult[]): string {
  if (!results.length) {
    return '未配置断言';
  }
  const passed = results.filter((item) => item.passed).length;
  return `${passed}/${results.length} 通过`;
}

export function prettyPrint(value: unknown): string {
  if (typeof value === 'string') {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }

  return JSON.stringify(value, null, 2);
}
