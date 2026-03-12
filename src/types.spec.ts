import { describe, it, expect } from 'vitest';
import type { PlanNode, ResourceChange } from './types';

describe('Project setup', () => {
    it('interfaces should be defined correctly', () => {
        const resource: ResourceChange = {
            address: 'aws_s3_bucket.bucket',
            type: 'aws_s3_bucket',
            name: 'bucket',
            change: {
                actions: ['create'],
                before: null,
                after: {},
                after_unknown: {}
            }
        };

        const node: PlanNode = {
            name: 'bucket',
            fullName: 'aws_s3_bucket.bucket',
            status: 'add',
            changeCount: 1,
            resource,
            children: {},
            actionCounts: { add: 1, delete: 0, change: 0, noop: 0 }
        };

        expect(node.name).toBe('bucket');
        expect(node.status).toBe('add');
    });
});
