import { mount } from '@vue/test-utils';
import { createAppI18n } from '@focus/i18n';
import { describe, expect, it } from 'vitest';
import FocusDial from './FocusDial.vue';

const withI18n = (locale: 'en' | 'pt-BR' = 'en') => ({ global: { plugins: [createAppI18n(locale)] } });

describe('FocusDial', () => {
  it('exposes one timer with a minute-granular label and hides the decorative copies', () => {
    const wrapper = mount(FocusDial, {
      props: { remainingMs: 24 * 60_000 + 10_000, plannedMs: 25 * 60_000, status: 'running', phase: 'focus' },
      ...withI18n(),
    });
    const timers = wrapper.findAll('[role="timer"]');
    expect(timers).toHaveLength(1);
    expect(timers[0]!.attributes('aria-label')).toBe('Focus. 25:00 remaining');
    expect(wrapper.findAll('[aria-hidden="true"]').length).toBeGreaterThan(0);
    expect(wrapper.text()).toContain('24:10');
  });

  it('fills while focusing and drains during a break', () => {
    const focus = mount(FocusDial, {
      props: { remainingMs: 15 * 60_000, plannedMs: 20 * 60_000, status: 'running', phase: 'focus' },
      ...withI18n(),
    });
    expect(focus.get('[data-level]').attributes('data-level')).toBe('0.25');

    const rest = mount(FocusDial, {
      props: { remainingMs: 15 * 60_000, plannedMs: 20 * 60_000, status: 'running', phase: 'shortBreak' },
      ...withI18n(),
    });
    expect(rest.get('[data-level]').attributes('data-level')).toBe('0.75');
  });

  it('stays empty when idle and never leaves the 0..1 range', () => {
    const idle = mount(FocusDial, {
      props: { remainingMs: 0, plannedMs: 0, status: 'idle', phase: 'focus' },
      ...withI18n(),
    });
    expect(idle.get('[data-level]').attributes('data-level')).toBe('0');

    const over = mount(FocusDial, {
      props: { remainingMs: 90 * 60_000, plannedMs: 25 * 60_000, status: 'running', phase: 'focus' },
      ...withI18n(),
    });
    expect(over.get('[data-level]').attributes('data-level')).toBe('0');
  });

  it('shows status as text and a glyph, not color alone', () => {
    const wrapper = mount(FocusDial, {
      props: { remainingMs: 60_000, plannedMs: 300_000, status: 'paused', phase: 'shortBreak' },
      ...withI18n(),
    });
    expect(wrapper.text()).toContain('Short break');
    expect(wrapper.text()).toContain('Paused');
    expect(wrapper.text()).toContain('⏸');
  });
});
