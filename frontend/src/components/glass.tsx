import type { CSSProperties } from "react";
import { RangeSlider, type RangeSliderProps } from "./liquid-glass/controls/RangeSlider";

export { GlassInput } from "./liquid-glass/glass-input";
export { GlassButton } from "./liquid-glass/glass-button";
export { GlassCard } from "./liquid-glass/glass-card";
export { GlassTabs } from "./liquid-glass/glass-tabs";
export { Checkbox } from "./liquid-glass/controls/Checkbox";
export { Switch } from "./liquid-glass/controls/Switch";

export function Slider({ disabled, ...props }: RangeSliderProps & { disabled?: boolean }) {
  const min = props.min ?? 0;
  const max = props.max ?? 100;
  const fraction = max > min ? ((props.value ?? min) - min) / (max - min) : 0;
  const style = { "--slider-fill": `${Math.min(1, Math.max(0, fraction)) * 100}%` } as CSSProperties;
  return (
    <fieldset className="songSlider" disabled={disabled} inert={disabled} style={style}>
      <RangeSlider size="sm" startIcon="none" endIcon="none" showValue={false} {...props} />
    </fieldset>
  );
}
