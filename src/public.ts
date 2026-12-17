/** Stable plugin SDK. Plugins must not import host or internal implementations. */
export type { EditFeedback } from './domain/EditFeedback.ts';
export { Shape } from './domain/Shape.ts';
export { Container } from './domain/Container.ts';
export { SvgDocument } from './domain/SvgDocument.ts';
export type {
  ShapeProvider, SvgElement, ShapeCreation, Command, CommandContext, DocumentStore,
  TreeDecorator, TreeRow, DocumentEvent, DocumentEventKind, AttributeHandler,
  AttributeContext, Plugin, PluginContext, Contributions, PluginManifest, PluginLoadResult,
} from './extensions/contracts.ts';
