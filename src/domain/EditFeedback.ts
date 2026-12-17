// 由命令在修改前取得，撤销时不重新读取最新的图形状态。
export interface EditFeedback {
  readonly message: string;
  readonly undo?: string;
}
