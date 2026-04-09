export function emitDashboardLog(component, event, level = "INFO", fields = {}) {
  const normalizedLevel = typeof level === "string" ? level.toUpperCase() : "INFO";

  return {
    ...fields,
    component,
    event,
    level: normalizedLevel,
    timestamp: new Date().toISOString(),
  };
}

export function logDashboardEvent(component, event, level = "INFO", fields = {}) {
  const record = emitDashboardLog(component, event, level, fields);
  const write = record.level === "WARN" || record.level === "ERROR" ? console.error : console.log;
  write(JSON.stringify(record));
  return record;
}
