import { describe, it, expect } from 'bun:test';
import { generateHTML } from '../src/template';
import { PlanNode } from '../src/types';

describe('generateHTML', () => {
  it('should generate HTML with JSON data', () => {
    const data: PlanNode = {
      name: 'root',
      fullName: 'root',
      status: 'add',
      changeCount: 1,
      children: {}
    };

    const html = generateHTML(data);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('window.PLAN_DATA = {"name":"root","fullName":"root","status":"add","changeCount":1,"children":{}};');
    expect(html).toContain('https://cdn.tailwindcss.com');
    expect(html).toContain('https://unpkg.com/react@18/umd/react.production.min.js');
  });

  it('should escape < in JSON data to prevent script injection', () => {
     const data: PlanNode = {
      name: 'root',
      fullName: 'root',
      status: 'add',
      changeCount: 1,
      children: {},
      resource: {
        address: 'test',
        type: 'test',
        name: 'test',
        change: {
            actions: ['create'],
            before: null,
            after: { tag: '</script><script>alert(1)</script>' },
            after_unknown: {}
        }
      }
    };

    const html = generateHTML(data);
    expect(html).not.toContain('</script><script>');
    expect(html).toContain('\\u003c/script>\\u003cscript>');
  });
});
