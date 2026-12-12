import { Container } from '../../public.ts';
export class Group extends Container {
  readonly tag = 'g';
  clone(): Group { return this.copyChildrenTo(new Group(this.id)); }
}
