import { inngest } from '../client';
import { createClient } from '@supabase/supabase-js';

export const rollupDailyAnalytics = inngest.createFunction(
  { id: 'rollup-daily-analytics' },
  { cron: '0 2 * * *' }, // 2am daily
  async ({ step }) => {
    const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    await step.run('compute-daily-rollup', async () => {
      // Get all creators who streamed yesterday
      const { data: streams } = await db.from('live_streams')
        .select('host_id, viewer_count, peak_viewers, gifts_value')
        .gte('started_at', `${yesterday}T00:00:00Z`)
        .lt('started_at', `${yesterday}T23:59:59Z`);

      if (!streams?.length) return;

      // Group by creator
      const creatorStats = new Map<string, { streams: number; viewers: number; peak: number; gifts: number }>();
      for (const stream of streams) {
        const existing = creatorStats.get(stream.host_id) || { streams: 0, viewers: 0, peak: 0, gifts: 0 };
        existing.streams++;
        existing.viewers += stream.viewer_count;
        existing.peak = Math.max(existing.peak, stream.peak_viewers);
        existing.gifts += stream.gifts_value;
        creatorStats.set(stream.host_id, existing);
      }

      // Upsert analytics
      for (const [creatorId, stats] of creatorStats) {
        await db.from('creator_analytics_daily').upsert({
          creator_id: creatorId,
          date: yesterday,
          streams_count: stats.streams,
          total_viewers: stats.viewers,
          peak_concurrent: stats.peak,
          gifts_received_value: stats.gifts,
        }, { onConflict: 'creator_id,date' });
      }
    });
  }
);
