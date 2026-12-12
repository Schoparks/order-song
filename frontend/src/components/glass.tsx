import type { CSSProperties } from "react";
import { GlassInput as Input, type GlassInputProps } from "./liquid-glass/glass-input";
import { GlassButton as Button, type GlassButtonProps } from "./liquid-glass/glass-button";
import { RangeSlider, type RangeSliderProps } from "./liquid-glass/controls/RangeSlider";

export { GlassCard } from "./liquid-glass/glass-card";
export { GlassTabs } from "./liquid-glass/glass-tabs";
export { Checkbox } from "./liquid-glass/controls/Checkbox";
export { Switch } from "./liquid-glass/controls/Switch";

// A dialog is skipped by the backdrop renderer. Frost the field fully so the
// list behind the dialog cannot show through its own text.
const fieldOptics = {
  tintColor: "#f9fbff",
  frostMix: 1,
  saturation: 1,
  mirror: 0,
  shadow: 0,
  outlineAlpha: 0.12,
  reflection: 0.1,
  rim: 0.4,
};

export function GlassInput(props: GlassInputProps) {
  return <Input tint={0.98} blur={20} optics={fieldOptics} clearLabel="清除" {...props} />;
}

export function GlassButton(props: GlassButtonProps) {
  return <Button pull={false} tempo="quick" {...props} />;
}

export function Slider({ disabled, ...props }: RangeSliderProps & { disabled?: boolean }) {
  const min = props.min ?? 0;
  const max = props.max ?? 100;
  const fraction = max > min ? ((props.value ?? min) - min) / (max - min) : 0;
  const style = { "--slider-fill": `${Math.min(1, Math.max(0, fraction)) * 100}%` } as CSSProperties;
  return (
    <fieldset className="songSlider" disabled={disabled} inert={disabled} style={style}>
      <RangeSlider size="sm" color="#0666d6" startIcon="none" endIcon="none" showValue={false} {...props} />
    </fieldset>
  );
}
