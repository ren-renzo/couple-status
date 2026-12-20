import type { ColorPickerProps } from './color-picker';

export function ColorPicker({ label, testID, value, onChange }: ColorPickerProps) {
  return (
    <input
      aria-label={label}
      data-testid={testID}
      onChange={(event) => onChange(event.currentTarget.value)}
      onInput={(event) => onChange(event.currentTarget.value)}
      style={{ width: 44, height: 44, padding: 4, boxSizing: 'border-box', cursor: 'pointer' }}
      type="color"
      value={value}
    />
  );
}
