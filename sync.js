"use strict";

const PlannerStore = (() => {
  const legacyKey = "mukhatati.records.v1";
  const recordPrefix = "mukhatati.record.v2.";
  const records = new Map();

  function readRecords() {
    const saved = new Map();
    const previous = JSON.parse(localStorage.getItem(legacyKey) || "{}");
    for (const record of Object.values(previous)) saved.set(record.id, record);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(recordPrefix)) continue;
      const record = JSON.parse(localStorage.getItem(key));
      if (record?.id) saved.set(record.id, record);
    }
    records.clear();
    for (const [id, record] of saved) records.set(id, record);
  }

  function set(record) {
    try {
      localStorage.setItem(recordPrefix + record.id, JSON.stringify(record));
    } catch {
      window.dispatchEvent(new Event("plannersaveerror"));
      return false;
    }
    records.set(record.id, record);
    window.dispatchEvent(new Event("plannerchange"));
    return true;
  }

  try {
    readRecords();
  } catch {
    window.addEventListener("DOMContentLoaded", () =>
      window.dispatchEvent(new Event("plannersaveerror")), { once: true });
  }
  window.addEventListener("storage", event => {
    if (event.key === null || event.key === legacyKey || event.key.startsWith(recordPrefix)) {
      readRecords();
      window.dispatchEvent(new Event("plannerchange"));
    }
  });

  return { list: () => Array.from(records.values()).filter(record => !record.deleted), set };
})();
