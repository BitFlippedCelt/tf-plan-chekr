import { describe, it, expect } from 'bun:test';
import { buildTree } from '../src/parser';
import { ResourceChange, PlanNode } from '../src/types';

describe('buildTree', () => {
  it('should build a simple tree for a single resource', () => {
    const changes: ResourceChange[] = [
      {
        address: 'aws_s3_bucket.main',
        type: 'aws_s3_bucket',
        name: 'main',
        change: { actions: ['create'], before: null, after: {}, after_unknown: {} }
      }
    ];

    const root = buildTree(changes);
    expect(root.name).toBe('root');
    expect(Object.keys(root.children)).toContain('aws_s3_bucket');
    expect(root.children['aws_s3_bucket'].children['main']).toBeDefined();
    expect(root.children['aws_s3_bucket'].children['main'].status).toBe('add');
  });

  it('should build a nested tree for modules', () => {
    const changes: ResourceChange[] = [
      {
        address: 'module.vpc.aws_vpc.main',
        type: 'aws_vpc',
        name: 'main',
        change: { actions: ['create'], before: null, after: {}, after_unknown: {} }
      },
      {
        address: 'module.vpc.aws_subnet.public',
        type: 'aws_subnet',
        name: 'public',
        change: { actions: ['no-op'], before: {}, after: {}, after_unknown: {} }
      }
    ];

    const root = buildTree(changes);
    const module = root.children['module'];
    const vpc = module.children['vpc'];

    expect(vpc.children['aws_vpc']).toBeDefined();
    expect(vpc.children['aws_vpc'].children['main']).toBeDefined();
    expect(vpc.children['aws_subnet']).toBeDefined();
    expect(vpc.children['aws_subnet'].children['public']).toBeDefined();
  });

  it('should aggregate status correctly', () => {
    const changes: ResourceChange[] = [
      {
        address: 'module.a.res1',
        type: 'res',
        name: 'res1',
        change: { actions: ['no-op'], before: {}, after: {}, after_unknown: {} }
      },
      {
        address: 'module.a.res2',
        type: 'res',
        name: 'res2',
        change: { actions: ['delete'], before: {}, after: null, after_unknown: {} }
      }
    ];

    const root = buildTree(changes);
    expect(root.children['module'].children['a'].status).toBe('delete');
  });
});
