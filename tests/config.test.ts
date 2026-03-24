import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { loadConfig } from '../src/config';

describe('loadConfig', () => {
  const testDir = path.join(os.tmpdir(), `tf-plan-checkr-test-${Math.random().toString(36).substring(2, 8)}`);
  const configPath = path.join(testDir, '.tf-plan-checkr.json');

  beforeEach(() => {
    fs.mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('should return defaults when config file does not exist', () => {
    const config = loadConfig(path.join(testDir, 'nonexistent.json'));
    expect(config).toEqual({});
  });

  it('should parse valid config with cli field', () => {
    fs.writeFileSync(configPath, JSON.stringify({ cli: 'terraform' }));
    const config = loadConfig(configPath);
    expect(config.cli).toBe('terraform');
  });

  it('should return defaults for malformed JSON', () => {
    fs.writeFileSync(configPath, '{not valid json!!!');
    const config = loadConfig(configPath);
    expect(config).toEqual({});
  });

  it('should return defaults when cli field is missing', () => {
    fs.writeFileSync(configPath, JSON.stringify({ other: 'value' }));
    const config = loadConfig(configPath);
    expect(config.cli).toBeUndefined();
  });

  it('should accept custom binary names in cli field', () => {
    fs.writeFileSync(configPath, JSON.stringify({ cli: '/usr/local/bin/tofu-custom' }));
    const config = loadConfig(configPath);
    expect(config.cli).toBe('/usr/local/bin/tofu-custom');
  });
});
