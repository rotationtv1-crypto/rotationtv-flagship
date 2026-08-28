import { inngest } from '../client';
import { createClient } from '@supabase/supabase-js';
import { AutomationEngine } from '@rotationtv/automation';

export const processAutomationEvent = inngest.createFunction(
  { id: 'process-automation-event', retries: 1 },
  { event: 'automation/trigger' },
  async ({ event, step }) => {
    const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);
    const engine = new AutomationEngine(db);

    const results = await step.run('execute-rules', async () => {
      return engine.processEvent({
        trigger: event.data.trigger,
        userId: event.data.userId,
        data: event.data.payload,
        timestamp: event.data.timestamp || new Date().toISOString(),
      });
    });

    return { results };
  }
);
