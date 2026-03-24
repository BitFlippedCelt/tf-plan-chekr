import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

export interface Config {
  cli?: string;
}

const DEFAULT_CONFIG_PATH = path.join(os.homedir(), '.tf-plan-checkr.json');

export function loadConfig(configPath: string = DEFAULT_CONFIG_PATH): Config {
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    const config: Config = {};
    if (typeof parsed.cli === 'string') {
      config.cli = parsed.cli;
    }
    return config;
  } catch {
    return {};
  }
}
