export interface ResourceChange {
  address: string;
  type: string;
  name: string;
  change: {
    actions: string[];
    before: unknown;
    after: unknown;
    after_unknown: unknown;
  };
}

export interface PlanNode {
  name: string;
  fullName: string;
  status: string; // noop, add, change, delete, retained, ignore
  changeCount: number;
  resource?: ResourceChange;
  actionCounts: Record<string, number>;
  children: Record<string, PlanNode>;
}
