const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A malformed id would make Postgres throw, so check ids that come from the browser first.
export const isUuid = (value: string) => UUID.test(value);
