import type { Plugin, PluginContext } from '../../public.ts';
import { ModifiedStar } from './ModifiedStar.ts';

export default class ModifiedStarPlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerDecorator(new ModifiedStar());
  }
}
