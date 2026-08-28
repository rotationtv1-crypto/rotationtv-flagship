import type { SupabaseClient } from '@supabase/supabase-js';
import type { AutomationTrigger, AutomationRule } from '@rotationtv/types';

export interface AutomationEvent {
  trigger: AutomationTrigger;
  userId: string;
  data: Record<string, unknown>;
  timestamp: string;
}

export interface ExecutionResult {
  ruleId: string;
  success: boolean;
  actionsExecuted: string[];
  isDryRun: boolean;
  error?: string;
  executionTimeMs: number;
}

/**
 * Policy-Bounded Automation Engine
 * 
 * Safety Features:
 * - Kill Switch: Global and per-rule emergency stop
 * - Dry Run: Test rules without executing actions
 * - Rate Limiting: Max executions per hour per rule
 * - Audit Trail: Every execution logged
 * - Action Boundaries: Only approved action types
 */
export class AutomationEngine {
  private globalKillSwitch = false;
  private readonly ALLOWED_ACTIONS = [
    'send_notification',
    'auto_reply_chat',
    'add_moderator',
    'start_pk_battle',
    'change_stream_title',
    'pin_message',
    'award_badge',
    'send_gift_back',
  ] as const;

  constructor(private readonly db: SupabaseClient) {}

  /**
   * Process an incoming event against all matching rules
   */
  async processEvent(event: AutomationEvent): Promise<ExecutionResult[]> {
    if (this.globalKillSwitch) {
      return [{ ruleId: 'global', success: false, actionsExecuted: [], isDryRun: false, error: 'Global kill switch active', executionTimeMs: 0 }];
    }

    // Get matching rules
    const { data: rules } = await this.db
      .from('automation_rules')
      .select('*')
      .eq('creator_id', event.userId)
      .eq('trigger', event.trigger)
      .eq('status', 'active')
      .eq('kill_switch', false);

    if (!rules?.length) return [];

    const results: ExecutionResult[] = [];

    for (const rule of rules) {
      const result = await this.executeRule(rule as unknown as AutomationRule, event);
      results.push(result);
    }

    return results;
  }

  /**
   * Execute a single automation rule
   */
  private async executeRule(rule: AutomationRule, event: AutomationEvent): Promise<ExecutionResult> {
    const startTime = Date.now();

    // Check rate limit
    if (!(await this.checkRateLimit(rule.id))) {
      return {
        ruleId: rule.id,
        success: false,
        actionsExecuted: [],
        isDryRun: rule.dry_run,
        error: 'Rate limit exceeded',
        executionTimeMs: Date.now() - startTime,
      };
    }

    // Evaluate conditions
    if (!this.evaluateConditions(rule.conditions, event.data)) {
      return {
        ruleId: rule.id,
        success: true,
        actionsExecuted: [],
        isDryRun: rule.dry_run,
        executionTimeMs: Date.now() - startTime,
      };
    }

    // Execute actions
    const actionsExecuted: string[] = [];
    let error: string | undefined;

    for (const action of rule.actions as Array<{ type: string; params: Record<string, unknown> }>) {
      // Validate action type
      if (!this.ALLOWED_ACTIONS.includes(action.type as typeof this.ALLOWED_ACTIONS[number])) {
        error = `Disallowed action: ${action.type}`;
        break;
      }

      if (rule.dry_run) {
        actionsExecuted.push(`[DRY RUN] ${action.type}`);
        continue;
      }

      try {
        await this.executeAction(action.type, action.params, event);
        actionsExecuted.push(action.type);
      } catch (e) {
        error = e instanceof Error ? e.message : 'Unknown error';
        break;
      }
    }

    const executionTimeMs = Date.now() - startTime;

    // Log execution
    await this.logExecution(rule.id, event, actionsExecuted, rule.dry_run, !error, error, executionTimeMs);

    // Update rule stats
    await this.db.from('automation_rules').update({
      execution_count: (rule.execution_count || 0) + 1,
      last_executed_at: new Date().toISOString(),
    }).eq('id', rule.id);

    return { ruleId: rule.id, success: !error, actionsExecuted, isDryRun: rule.dry_run, error, executionTimeMs };
  }

  /**
   * Evaluate conditions against event data
   */
  private evaluateConditions(conditions: Record<string, unknown>, data: Record<string, unknown>): boolean {
    for (const [key, expected] of Object.entries(conditions)) {
      if (key === '$gte' || key === '$lte' || key === '$eq') continue;

      const actual = data[key];
      if (typeof expected === 'object' && expected !== null) {
        const cond = expected as Record<string, number>;
        if (cond.$gte && (actual as number) < cond.$gte) return false;
        if (cond.$lte && (actual as number) > cond.$lte) return false;
        if (cond.$eq && actual !== cond.$eq) return false;
      } else {
        if (actual !== expected) return false;
      }
    }
    return true;
  }

  /**
   * Execute a single action
   */
  private async executeAction(type: string, params: Record<string, unknown>, event: AutomationEvent): Promise<void> {
    switch (type) {
      case 'send_notification':
        await this.db.from('notifications').insert({
          user_id: params.target_user_id || event.userId,
          type: 'system',
          title: params.title as string,
          body: params.body as string,
        });
        break;
      case 'auto_reply_chat':
        // Handled by stream chat system
        break;
      case 'pin_message':
        await this.db.from('chat_messages').update({ is_pinned: true }).eq('id', params.message_id);
        break;
      default:
        throw new Error(`Action handler not implemented: ${type}`);
    }
  }

  /**
   * Check rate limiting for a rule
   */
  private async checkRateLimit(ruleId: string): Promise<boolean> {
    const oneHourAgo = new Date(Date.now() - 3600000).toISOString();
    const { count } = await this.db
      .from('automation_executions')
      .select('*', { count: 'exact', head: true })
      .eq('rule_id', ruleId)
      .gte('created_at', oneHourAgo);

    return (count || 0) < 100; // Default max 100/hour
  }

  /**
   * Log execution to audit trail
   */
  private async logExecution(
    ruleId: string,
    event: AutomationEvent,
    actions: string[],
    isDryRun: boolean,
    success: boolean,
    error: string | undefined,
    executionTimeMs: number
  ): Promise<void> {
    await this.db.from('automation_executions').insert({
      rule_id: ruleId,
      trigger_event: event,
      actions_executed: actions,
      is_dry_run: isDryRun,
      success,
      error_message: error || null,
      execution_time_ms: executionTimeMs,
    });
  }

  // === Admin Controls ===

  /** Activate global kill switch */
  activateGlobalKillSwitch(): void {
    this.globalKillSwitch = true;
  }

  /** Deactivate global kill switch */
  deactivateGlobalKillSwitch(): void {
    this.globalKillSwitch = false;
  }

  /** Kill switch for a single rule */
  async activateRuleKillSwitch(ruleId: string): Promise<void> {
    await this.db.from('automation_rules').update({
      kill_switch: true,
      status: 'disabled',
    }).eq('id', ruleId);
  }

  /** Toggle dry run for a rule */
  async setDryRun(ruleId: string, enabled: boolean): Promise<void> {
    await this.db.from('automation_rules').update({ dry_run: enabled }).eq('id', ruleId);
  }
}
