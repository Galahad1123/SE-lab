import type { EditFeedback } from './EditFeedback.ts';

export abstract class Shape {
  readonly id: string;
  abstract readonly tag: string;
  protected attributes: Map<string, string> = new Map();
  protected abstract readonly geometry: readonly string[];
  protected abstract readonly xKeys: readonly string[];
  protected abstract readonly yKeys: readonly string[];
  constructor(id: string) {
    if (!id || /[\s<>"'&]/u.test(id)) throw new Error('invalid id');
    this.id = id;
  }
  get label(): string { return `${this.tag}#${this.id}`; }
  creationSummary(): string { return `${this.label} created`; }
  moveFeedback(dx: number, dy: number): EditFeedback {
    return { message: `${this.label} moved by (${dx},${dy})` };
  }
  attributeFeedback(attr: string, value: string): EditFeedback {
    return { message: `${this.label} updated: ${attr}=${JSON.stringify(value)}` };
  }
  get children(): readonly Shape[] { return []; }
  get text(): string { return ''; }
  appendText(value: string): void { if (value.trim()) throw new Error('unexpected text'); }
  details(): string { return this.entries().map(([k,v])=>`${k}=${v}`).join(' '); }
  entries(): [string, string][] { return [...this.attributes]; }
  /** Plugins override for serialized metadata such as data-kind. */
  serializationEntries(): [string, string][] { return this.entries(); }
  /** Reject broken composite invariants before a transaction commits. */
  validate(): void {}
  set(attr: string, value: string): void {
    if (![...this.geometry, 'fill', 'stroke', 'stroke-width'].includes(attr)) throw new Error(`unknown attribute: ${attr}`);
    if (this.geometry.includes(attr) || attr === 'stroke-width') {
      const n = Number(value);
      if (!value.trim() || !Number.isFinite(n)) throw new Error(`invalid number: ${value}`);
      if (['width','height','r','rx','ry','stroke-width'].includes(attr) && n < 0) throw new Error(`${attr} must be non-negative`);
      value = String(n);
    }
    this.attributes.set(attr, value);
  }
  move(dx: number, dy: number): void {
    for (const key of this.xKeys) this.set(key, String(Number(this.attributes.get(key) ?? 0) + dx));
    for (const key of this.yKeys) this.set(key, String(Number(this.attributes.get(key) ?? 0) + dy));
  }
  scale(factor: number): void {
    for (const key of this.geometry) this.set(key, String(Number(this.attributes.get(key) ?? 0) * factor));
  }
  abstract clone(): Shape;
  protected copyTo<T extends Shape>(other: T): T { for (const [k,v] of this.attributes) other.set(k,v); return other; }
  summary(): string { return `${this.label}${this.entries().map(([k,v]) => ` ${k}=${v}`).join('')}${this.text ? ` ${JSON.stringify(this.text)}` : ''}`; }
}
