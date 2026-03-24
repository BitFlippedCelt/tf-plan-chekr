import { describe, it, expect } from 'bun:test';
import { detectCli } from '../src/runner';

describe('detectCli', () => {
  const alwaysFound: (cmd: string) => string | null = (cmd) => `/usr/bin/${cmd}`;

  it('should return --cli flag value when provided', () => {
    const result = detectCli({ cliFlag: 'terraform', configCli: undefined, which: alwaysFound });
    expect(result).toBe('terraform');
  });

  it('should return config cli when no flag provided', () => {
    const result = detectCli({ cliFlag: undefined, configCli: 'tofu', which: alwaysFound });
    expect(result).toBe('tofu');
  });

  it('should prefer --cli flag over config', () => {
    const result = detectCli({ cliFlag: 'terraform', configCli: 'tofu', which: alwaysFound });
    expect(result).toBe('terraform');
  });

  it('should auto-detect tofu on PATH when no flag or config', () => {
    const result = detectCli({
      cliFlag: undefined,
      configCli: undefined,
      which: (cmd: string) => cmd === 'tofu' ? '/usr/bin/tofu' : null,
    });
    expect(result).toBe('tofu');
  });

  it('should fall back to terraform if tofu not on PATH', () => {
    const result = detectCli({
      cliFlag: undefined,
      configCli: undefined,
      which: (cmd: string) => cmd === 'terraform' ? '/usr/bin/terraform' : null,
    });
    expect(result).toBe('terraform');
  });

  it('should throw if nothing found', () => {
    expect(() => detectCli({
      cliFlag: undefined,
      configCli: undefined,
      which: () => null,
    })).toThrow('No OpenTofu or Terraform CLI found');
  });

  it('should validate config cli value exists on PATH', () => {
    expect(() => detectCli({
      cliFlag: undefined,
      configCli: 'nonexistent-binary',
      which: () => null,
    })).toThrow('nonexistent-binary');
  });

  it('should validate --cli flag value exists on PATH', () => {
    expect(() => detectCli({
      cliFlag: 'bad-binary',
      configCli: undefined,
      which: () => null,
    })).toThrow('bad-binary');
  });
});
