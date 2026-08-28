import { Inngest } from 'inngest';

export const inngest = new Inngest({
  id: 'rotationtv',
  eventKey: process.env.INNGEST_EVENT_KEY,
});
