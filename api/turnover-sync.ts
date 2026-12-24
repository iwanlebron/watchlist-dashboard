import { handleSchedule } from '@vercel/schedules';
import { buildTurnoverPayload } from '../server/turnoverService.mjs';

export const POST = handleSchedule(async (metadata) => {
  const payload = await buildTurnoverPayload();
  console.log(
    `[turnover-sync] run=${metadata.executionId} scheduled=${metadata.scheduledAt.toISOString()} ` +
      `cn=${payload.markets.cn.latest?.amount ?? 'n/a'} ` +
      `hk=${payload.markets.hk.latest?.amount ?? 'n/a'} ` +
      `us=${payload.markets.us.latest?.amount ?? 'n/a'} ` +
      `crypto=${payload.markets.crypto.latest?.amount ?? 'n/a'} ` +
      `crcl=${payload.stocks.circle.latest?.amount ?? 'n/a'} ` +
      `goog=${payload.stocks.google.latest?.amount ?? 'n/a'} ` +
      `tencent=${payload.stocks.tencent.latest?.amount ?? 'n/a'}`,
  );
});
