import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseTvReminderIntentFromText,
  buildTvReminderReanalysisPrompt,
  isTvReminderDue,
  clampTvReminderMinutes,
  formatTvReminderDuration,
} from '../src/lib/tradingView';

const TRADING_VIEW_SRC = fs.readFileSync(path.resolve('src/lib/tradingView.ts'), 'utf-8');
const BRAIN_SRC = fs.readFileSync(path.resolve('src/masterBrainService.ts'), 'utf-8');
const APP_SRC = fs.readFileSync(path.resolve('src/App.tsx'), 'utf-8');

function countSrcFiles(dir: string): number {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += countSrcFiles(full);
    else total += 1;
  }
  return total;
}

describe('Deferred & Periodic Price Reminder (30 tests)', () => {
  it('01: parses exact screenshot prompt "bạn có thể sau 10p nói tôi về giá được ko"', () => {
    const parsed = parseTvReminderIntentFromText('bạn có thể sau 10p nói tôi về giá được ko', false);
    expect(parsed).toEqual({
      action: 'set',
      intervalMinutes: 10,
      rawMinutesRequested: 10,
      clamped: false,
      symbol: null,
    });
  });

  it('02: parses "sau 10 phút báo giá BTC"', () => {
    expect(parseTvReminderIntentFromText('sau 10 phút báo giá BTC')).toMatchObject({
      action: 'set',
      intervalMinutes: 10,
      symbol: 'BINANCE:BTCUSDT',
    });
  });

  it('03: parses "15p nữa nói tôi giá SOL"', () => {
    expect(parseTvReminderIntentFromText('15p nữa nói tôi giá SOL')).toMatchObject({
      action: 'set',
      intervalMinutes: 15,
      symbol: 'BINANCE:SOLUSDT',
    });
  });

  it('04: parses "30ph nữa cập nhật giá vàng"', () => {
    expect(parseTvReminderIntentFromText('30ph nữa cập nhật giá vàng')).toMatchObject({
      action: 'set',
      intervalMinutes: 30,
      symbol: 'OANDA:XAUUSD',
    });
  });

  it('05: parses "1g nữa báo giá ETH"', () => {
    expect(parseTvReminderIntentFromText('1g nữa báo giá ETH')).toMatchObject({
      action: 'set',
      intervalMinutes: 60,
      symbol: 'BINANCE:ETHUSDT',
    });
  });

  it('06: parses "1h30 nữa kiểm tra giá BTC"', () => {
    expect(parseTvReminderIntentFromText('1h30 nữa kiểm tra giá BTC')).toMatchObject({
      action: 'set',
      intervalMinutes: 90,
      symbol: 'BINANCE:BTCUSDT',
    });
  });

  it('07: parses "2 tiếng nữa gửi giá XAUUSD"', () => {
    expect(parseTvReminderIntentFromText('2 tiếng nữa gửi giá XAUUSD')).toMatchObject({
      action: 'set',
      intervalMinutes: 120,
      symbol: 'OANDA:XAUUSD',
    });
  });

  it('08: parses "sau 1 ngày báo lại giá"', () => {
    expect(parseTvReminderIntentFromText('sau 1 ngày báo lại giá')).toMatchObject({
      action: 'set',
      intervalMinutes: 1440,
      clamped: false,
    });
  });

  it('09: parses "mỗi 10p báo giá BTC"', () => {
    expect(parseTvReminderIntentFromText('mỗi 10p báo giá BTC')).toMatchObject({
      action: 'set',
      intervalMinutes: 10,
      symbol: 'BINANCE:BTCUSDT',
    });
  });

  it('10: parses "cứ 20ph gửi giá ETH"', () => {
    expect(parseTvReminderIntentFromText('cứ 20ph gửi giá ETH')).toMatchObject({
      action: 'set',
      intervalMinutes: 20,
      symbol: 'BINANCE:ETHUSDT',
    });
  });

  it('11: parses "bạn hẹn sau 5p nhắn giá nhé"', () => {
    expect(parseTvReminderIntentFromText('bạn hẹn sau 5p nhắn giá nhé')).toMatchObject({
      action: 'set',
      intervalMinutes: 5,
      clamped: false,
    });
  });

  it('12: parses "sau 45 phút phân tích lại cho tôi"', () => {
    expect(parseTvReminderIntentFromText('sau 45 phút phân tích lại cho tôi')).toMatchObject({
      action: 'set',
      intervalMinutes: 45,
    });
  });

  it('13: parses "in 10 min tell me the price"', () => {
    expect(parseTvReminderIntentFromText('in 10 min tell me the price')).toMatchObject({
      action: 'set',
      intervalMinutes: 10,
      clamped: false,
    });
  });

  it('14: parses "after 15m update BTC price"', () => {
    expect(parseTvReminderIntentFromText('after 15m update BTC price')).toMatchObject({
      action: 'set',
      intervalMinutes: 15,
      symbol: 'BINANCE:BTCUSDT',
    });
  });

  it('15: parses "in 1 hour check ETH price"', () => {
    expect(parseTvReminderIntentFromText('in 1 hour check ETH price')).toMatchObject({
      action: 'set',
      intervalMinutes: 60,
      symbol: 'BINANCE:ETHUSDT',
    });
  });

  it('16: parses "every 30m send SOL price"', () => {
    expect(parseTvReminderIntentFromText('every 30m send SOL price')).toMatchObject({
      action: 'set',
      intervalMinutes: 30,
      symbol: 'BINANCE:SOLUSDT',
    });
  });

  it('17: clamps sub-minimum "sau 2p nói tôi về giá" to 5 minutes', () => {
    expect(parseTvReminderIntentFromText('sau 2p nói tôi về giá')).toMatchObject({
      action: 'set',
      intervalMinutes: 5,
      rawMinutesRequested: 2,
      clamped: true,
    });
  });

  it('18: clamps over-maximum "sau 3 ngày báo giá" to 1440 minutes', () => {
    expect(parseTvReminderIntentFromText('sau 3 ngày báo giá')).toMatchObject({
      action: 'set',
      intervalMinutes: 1440,
      rawMinutesRequested: 4320,
      clamped: true,
    });
  });

  it('19: handles "tắt nhắc", "hủy lịch", and "stop reminder" as off', () => {
    expect(parseTvReminderIntentFromText('tắt nhắc')).toEqual({ action: 'off' });
    expect(parseTvReminderIntentFromText('hủy lịch')).toEqual({ action: 'off' });
    expect(parseTvReminderIntentFromText('stop reminder')).toEqual({ action: 'off' });
  });

  it('20: does NOT hijack normal "phân tích BTC khung 4h"', () => {
    expect(parseTvReminderIntentFromText('phân tích BTC khung 4h', true)).toBeNull();
    expect(parseTvReminderIntentFromText('phân tích BTC khung 4h', false)).toBeNull();
  });

  it('21: does NOT hijack normal "giá vàng hôm nay bao nhiêu"', () => {
    expect(parseTvReminderIntentFromText('giá vàng hôm nay bao nhiêu', false)).toBeNull();
    expect(parseTvReminderIntentFromText('giá vàng hôm nay bao nhiêu', true)).toBeNull();
  });

  it('22: does NOT hijack normal "mua BTC bây giờ được ko"', () => {
    expect(parseTvReminderIntentFromText('mua BTC bây giờ được ko', false)).toBeNull();
  });

  it('23: does NOT hijack normal "xem biểu đồ ETH 15m"', () => {
    expect(parseTvReminderIntentFromText('xem biểu đồ ETH 15m', false)).toBeNull();
  });

  it('24: guards against self-matching scheduled prompt header (no infinite loop)', () => {
    const prompt = buildTvReminderReanalysisPrompt(
      {
        enabled: true,
        symbol: 'BINANCE:BTCUSDT',
        displaySymbol: 'BTCUSDT',
        intervalMinutes: 10,
        lastRunAt: 1000,
        nextRunAt: 601000,
      },
      true
    );
    expect(parseTvReminderIntentFromText(prompt, false)).toBeNull();
    expect(parseTvReminderIntentFromText('[ĐẾN GIỜ NHẮC] sau 10p báo giá BTC', false)).toBeNull();
    expect(parseTvReminderIntentFromText('[SCHEDULED RE-ANALYSIS] in 10m update BTC', false)).toBeNull();
  });

  it('25: isTvReminderDue accurately flips from false to true at nextRunAt', () => {
    const sched = {
      enabled: true,
      symbol: 'BINANCE:BTCUSDT',
      displaySymbol: 'BTCUSDT',
      intervalMinutes: 10,
      lastRunAt: 1_000,
      nextRunAt: 601_000,
    };
    expect(isTvReminderDue(sched, 600_999)).toBe(false);
    expect(isTvReminderDue(sched, 601_000)).toBe(true);
    expect(isTvReminderDue({ ...sched, enabled: false }, 900_000)).toBe(false);
  });

  it('26: clampTvReminderMinutes & formatTvReminderDuration behave cleanly for 10m', () => {
    expect(clampTvReminderMinutes(10)).toBe(10);
    expect(formatTvReminderDuration(10, true)).toContain('10');
    expect(formatTvReminderDuration(10, false)).toContain('10');
  });

  it('27: masterBrainService informs model about built-in reminder capability', () => {
    expect(BRAIN_SRC).toContain('KHẢ NĂNG HỆ THỐNG — HẸN GIỜ & GỬI GIÁ ĐỊNH KỲ');
    expect(BRAIN_SRC).toContain('TUYỆT ĐỐI KHÔNG nói "tôi không có cơ chế tự động gửi tin nhắn sau một khoảng thời gian"');
  });

  it('28: App.tsx runs reminder check on handleSend (before mode checks) and on interval/focus', () => {
    expect(APP_SRC).toContain('parseTvReminderIntentFromText(textBase, lastAskedReminder)');
    expect(APP_SRC).toContain('window.setInterval(checkDueReminder, 5000)');
    expect(APP_SRC).toContain("window.addEventListener('focus', onFocusOrVis)");
  });

  it('29: new regexes in tradingView.ts contain no lookbehinds or named groups', () => {
    expect(TRADING_VIEW_SRC).not.toMatch(/\(\?<[=!]/);
    expect(TRADING_VIEW_SRC).not.toMatch(/\(\?<[a-zA-Z_]/);
  });

  it('30: src/ maintains strictly 98 files', () => {
    expect(countSrcFiles(path.resolve('src'))).toBe(98);
  });
});
