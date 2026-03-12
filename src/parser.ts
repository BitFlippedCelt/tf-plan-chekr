import { ResourceChange, PlanNode } from './types';

const STATUS_PRIORITY: Record<string, number> = {
  'ignore': 0,
  'noop': 1,
  'retained': 2,
  'change': 3,
  'add': 4,
  'delete': 5,
};

function getStatusFromActions(actions: string[]): string {
  if (actions.length === 0 || (actions.length === 1 && actions[0] === 'no-op')) {
    return 'noop';
  }
  if (actions.includes('create')) {
    return 'add';
  }
  if (actions.includes('delete')) {
    return 'delete';
  }
  if (actions.includes('update')) {
    return 'change';
  }
  return 'change'; // Default to change if unknown
}

function updateStatus(currentStatus: string, newStatus: string): string {
  const currentPriority = STATUS_PRIORITY[currentStatus] || 0;
  const newPriority = STATUS_PRIORITY[newStatus] || 0;
  return newPriority > currentPriority ? newStatus : currentStatus;
}

export function buildTree(resourceChanges: ResourceChange[]): PlanNode {
  const root: PlanNode = {
    name: 'root',
    fullName: 'root',
    status: 'noop',
    children: {},
    changeCount: 0,
    actionCounts: {
      add: 0,
      delete: 0,
      change: 0,
      noop: 0,
    },
  };

  for (const resource of resourceChanges) {
    const parts = resource.address.split('.');
    let currentNode = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isLast = i === parts.length - 1;
      const fullName = parts.slice(0, i + 1).join('.');

      if (!currentNode.children[part]) {
        currentNode.children[part] = {
          name: part,
          fullName: fullName,
          status: 'noop', // Default
          children: {},
          changeCount: 0,
          actionCounts: {
            add: 0,
            delete: 0,
            change: 0,
            noop: 0,
          },
        };
      }

      const nextNode = currentNode.children[part];

      if (isLast) {
        nextNode.resource = resource;
        const status = getStatusFromActions(resource.change.actions);
        nextNode.status = status;
        if (status !== 'noop') {
          nextNode.changeCount = 1;
        }
      }

      currentNode = nextNode;
    }
  }

  // Final pass to calculate status and counts for all nodes recursively
  calculateAggregateStats(root);

  return root;
}

function calculateAggregateStats(node: PlanNode): void {
  const childNames = Object.keys(node.children);

  // Initialize with node's own resource status if it exists
  if (node.resource) {
    node.actionCounts[node.status as keyof typeof node.actionCounts]++;
  }

  if (childNames.length === 0) {
    return;
  }

  let totalChangeCount = 0;
  let aggregatedStatus = node.status; // Start with current status (if it's a resource itself)

  for (const name of childNames) {
    const child = node.children[name];
    calculateAggregateStats(child);
    totalChangeCount += child.changeCount;
    aggregatedStatus = updateStatus(aggregatedStatus, child.status);

    // Aggregate action counts from children
    for (const key in child.actionCounts) {
      node.actionCounts[key] = (node.actionCounts[key] || 0) + child.actionCounts[key];
    }
  }

  node.changeCount += totalChangeCount;
  node.status = aggregatedStatus;
}
