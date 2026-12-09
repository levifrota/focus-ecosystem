import { describe, expect, it } from 'vitest';
import { InvalidTransitionError } from './engine';
import { syncErrorKind } from './syncError';

describe('syncErrorKind', () => {
  it('reports engine conflicts', () => {
    expect(syncErrorKind(new InvalidTransitionError('running', 'start'), true)).toBe('conflict');
  });

  it('does not call a rejected request an offline problem', () => {
    expect(syncErrorKind({ code: 'permission-denied' }, true)).toBe('denied');
  });

  it.each(['unavailable', 'deadline-exceeded'])('treats %s as offline', (code) => {
    expect(syncErrorKind({ code }, true)).toBe('offline');
  });

  it('treats any failure as offline when the device has no connection', () => {
    expect(syncErrorKind(new Error('boom'), false)).toBe('offline');
  });

  it('falls back to a generic failure when online', () => {
    expect(syncErrorKind(new Error('boom'), true)).toBe('failed');
    expect(syncErrorKind(undefined, true)).toBe('failed');
  });
});
