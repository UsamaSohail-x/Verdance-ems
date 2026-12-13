import { AlertRule } from '../rules/model.js';
import { Alert } from './model.js';

export function breached(rule, value) {
  if (!rule.enabled || !Number.isFinite(value)) return false;
  return rule.operator === 'gt' ? value > rule.threshold : rule.operator === 'lt' && value < rule.threshold;
}

// Missing data is not a recovery. Compare only a rule's own sensor and metric.
export function alertChanges(rules, active, readings, time) {
  const bySensor = new Map(readings.map(row => [String(row.sensorId), row]));
  const byRule = new Map(rules.filter(rule => rule.enabled).map(rule => [String(rule._id), rule]));
  const held = new Set();
  const closed = [];
  const opened = [];
  for (const alert of active) {
    const key = String(alert.ruleId);
    const rule = byRule.get(key);
    const value = bySensor.get(String(alert.sensorId))?.values[alert.metric];
    let reason;
    if (!rule) reason = 'rule-inactive';
    else if (rule.threshold !== alert.threshold || rule.operator !== alert.operator ||
      rule.severity !== alert.severity) reason = 'rule-changed';
    else if (Number.isFinite(value) && !breached(rule, value)) reason = 'recovered';
    if (reason) closed.push({ id: alert._id, reason });
    else held.add(key);
  }

  for (const [key, rule] of byRule) {
    if (held.has(key)) continue;
    const row = bySensor.get(String(rule.sensorId));
    const value = row?.values[rule.metric];
    if (breached(rule, value)) {
      opened.push({
        ruleId: rule._id, sensorId: rule.sensorId, stationId: row.stationId, category: row.group,
        metric: rule.metric, operator: rule.operator, threshold: rule.threshold,
        severity: rule.severity, value, openedAt: time,
      });
    }
  }
  return { closed, opened };
}

export async function evaluateAlerts(readings, time, session) {
  const rules = await AlertRule.find({ enabled: true }).session(session).lean();
  const active = await Alert.find({ open: true }).session(session).lean();
  const { closed, opened } = alertChanges(rules, active, readings, time);
  if (closed.length) {
    await Alert.bulkWrite(closed.map(({ id, reason }) => ({
      updateOne: { filter: { _id: id, open: true }, update: { $set: { open: false, closedAt: time, reason } } },
    })), { session });
  }
  if (opened.length) await Alert.insertMany(opened, { session });
  return Boolean(closed.length || opened.length);
}
