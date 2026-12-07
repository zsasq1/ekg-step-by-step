import { ArrowsOutLineHorizontal, Heartbeat, ListNumbers, Prohibit, Ruler, Waveform, type IconProps } from '@phosphor-icons/react';
import type { ModuleMeta } from '../../content/course';

const MAP = { Ruler, ListNumbers, Waveform, Prohibit, ArrowsOutLineHorizontal, Heartbeat };

export function ModuleIcon({ name, ...rest }: { name: ModuleMeta['icon'] } & IconProps) {
  const I = MAP[name];
  return <I aria-hidden="true" {...rest} />;
}
