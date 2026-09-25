import { describe, expect, it } from 'vitest';
import { API_VERSION } from './version';

describe('API_VERSION', () => {
  it('is a semver-looking string', () => {
    expect(API_VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });
});
