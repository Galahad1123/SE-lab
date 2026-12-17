import type { Plugin, PluginContext } from '../../public.ts';
import { BoxAttributes } from './BoxAttributes.ts';
import { BoxProvider } from './BoxProvider.ts';
import { BoxTypeLabel } from './BoxTypeLabel.ts';

export default class BoxPlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerShape(new BoxProvider());
    context.registerAttribute(new BoxAttributes());
    context.registerDecorator(new BoxTypeLabel());
  }
}
