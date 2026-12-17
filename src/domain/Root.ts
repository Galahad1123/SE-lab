import { Container } from './Container.ts';

export class Root extends Container {
  readonly tag = 'svg';
  clone(): Root { return this.copyChildrenTo(new Root(this.id)); }
}
