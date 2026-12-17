import ts from 'typescript';

export type Group = '内核' | '装配处' | '插件';
export interface Counts {
  lines: number;
  complexity: number;
}

const shortCircuits = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken,
]);

export class SourceMetrics {
  static classify(path: string): Group | undefined {
    if (!path.startsWith('src/') || !/\.[cm]?[jt]sx?$/.test(path)) return;
    if (/\/(?:__tests__|tests?|fixtures|verify|scripts|node_modules|dist|build|coverage)\//.test(path)) return;
    if (/\.(?:test|spec|d)\.[cm]?[jt]sx?$/.test(path)) return;
    if (path.startsWith('src/plugins/')) return '插件';
    if (path.startsWith('src/host/') || path === 'src/main.ts') return '装配处';
    return '内核';
  }

  static measure(path: string, source: string): Counts {
    const lines = source === '' ? 0 : source.replace(/\r?\n$/, '').split(/\r?\n/).length;
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
    // 模块内有顶层执行语句时，对这段初始化逻辑单独计一个入口。
    let complexity = file.statements.some(s =>
      ts.isVariableStatement(s) || ts.isExpressionStatement(s) || ts.isIfStatement(s)
      || ts.isIterationStatement(s, false) || ts.isTryStatement(s) || ts.isSwitchStatement(s)
    ) ? 1 : 0;
    const visit = (node: ts.Node): void => {
      if (ts.isFunctionLike(node) && 'body' in node && node.body) complexity++;
      if (ts.isIfStatement(node) || ts.isIterationStatement(node, false) || ts.isConditionalExpression(node)
        || ts.isCatchClause(node) || ts.isCaseClause(node)
        || (ts.isBinaryExpression(node) && shortCircuits.has(node.operatorToken.kind))
        || ((ts.isParameter(node) || ts.isBindingElement(node)) && node.initializer)
        || (ts.isOptionalChain(node) && 'questionDotToken' in node && node.questionDotToken)) complexity++;
      ts.forEachChild(node, visit);
    };
    visit(file);
    return { lines, complexity };
  }
}
