export const KINDS = {
  table: /(?<!storage|Buffer|Array)\.from\(\s*['"`]([\w.]+)['"`]/g,
  rpc: /\.rpc\(\s*['"`]([\w.]+)['"`]/g,
  channel: /\.channel\(\s*['"`]([^'"`]+)['"`]/g,
  bucket: /\.storage\s*\.from\(\s*['"`]([\w.-]+)['"`]/g,
  channelAny: /\.channel\(\s*([^)]+)\)/g,
  realtimeOn: /\.on\(\s*['"`]postgres_changes['"`]/g,
  removeChannel: /\.removeChannel\(/g,
  dynamicTable: /(?<!storage|Buffer|Array)\.from\(\s*(?![\s'"`])([A-Za-z_$][\w$.]*)\s*\)/g,
  storageAny: /\.storage\b/g,
};
