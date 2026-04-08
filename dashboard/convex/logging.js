export function emitConvexLog(component, event, level = "INFO", fields = {}) {
  return {
    ...fields,
    component,
    event,
    level,
    timestamp: new Date().toISOString(),
  };
}

export function logConvexEvent(component, event, level = "INFO", fields = {}) {
  const record = emitConvexLog(component, event, level, fields);
  console.log(JSON.stringify(record));
  return record;
}
