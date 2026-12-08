import { mount } from '@vue/test-utils';
import { createAppI18n } from '@focus/i18n';
import { describe, expect, it } from 'vitest';
import TimerDisplay from './TimerDisplay.vue';
import ChoiceGroup from './ChoiceGroup.vue';

const withI18n = (locale: 'en' | 'pt-BR' = 'en') => ({ global: { plugins: [createAppI18n(locale)] } });

describe('TimerDisplay', () => {
  it('exposes a timer role with a minute-granular spoken label and hides the ticking digits', () => {
    const wrapper = mount(TimerDisplay, {
      props: { remainingMs: 24 * 60_000 + 10_000, status: 'running', phase: 'focus' },
      ...withI18n(),
    });
    const timer = wrapper.get('[role="timer"]');
    expect(timer.attributes('aria-label')).toBe('Focus. 25:00 remaining');
    expect(timer.get('[aria-hidden="true"]').text()).toBe('24:10');
  });

  it('shows status as text and a glyph, not color alone', () => {
    const wrapper = mount(TimerDisplay, {
      props: { remainingMs: 60_000, status: 'paused', phase: 'shortBreak' },
      ...withI18n(),
    });
    expect(wrapper.text()).toContain('Short break');
    expect(wrapper.text()).toContain('Paused');
    expect(wrapper.text()).toContain('⏸');
  });

  it('is translated', () => {
    const wrapper = mount(TimerDisplay, {
      props: { remainingMs: 0, status: 'idle', phase: 'focus' },
      ...withI18n('pt-BR'),
    });
    expect(wrapper.text()).toContain('Pronto');
  });
});

describe('ChoiceGroup', () => {
  const options = [
    { value: 'a', label: 'Alpha' },
    { value: 'b', label: 'Beta' },
  ];

  it('renders a labelled radio group and updates v-model on selection', async () => {
    const wrapper = mount(ChoiceGroup, {
      props: {
        legend: 'Pick one',
        options,
        modelValue: 'a',
        'onUpdate:modelValue': (v: string) => wrapper.setProps({ modelValue: v }),
      },
    });
    expect(wrapper.get('legend').text()).toBe('Pick one');
    const radios = wrapper.findAll('input[type="radio"]');
    expect(radios).toHaveLength(2);
    expect((radios[0]!.element as HTMLInputElement).checked).toBe(true);
    await radios[1]!.setValue();
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['b']);
  });

  it('shares one name across radios so arrow keys move between them', () => {
    const wrapper = mount(ChoiceGroup, { props: { legend: 'x', options, modelValue: 'a' } });
    const names = wrapper.findAll('input').map((i) => i.attributes('name'));
    expect(new Set(names).size).toBe(1);
    expect(names[0]).toBeTruthy();
  });
});
