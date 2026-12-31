import { describe, expect, it } from 'vitest';
import fixture from '../test/fixtures/openapi.json';
import type { OpenApiDocument } from '../api/types';
import { filterOperations, flattenOperations, groupByTag, requestModelName, responseModels } from './openapi';

const doc = fixture as unknown as OpenApiDocument;

describe('openapi helpers', () => {
  it('flattens every operation in the real document (eight routes)', () => {
    const ops = flattenOperations(doc);
    expect(ops).toHaveLength(8);
    expect(ops.map((o) => `${o.method} ${o.path}`)).toContain('POST /v1/tools/{name}/invoke');
  });

  it('names request and response models, including list responses', () => {
    const invoke = flattenOperations(doc).find((o) => o.path === '/v1/tools/{name}/invoke')!;
    expect(requestModelName(invoke.op)).toBe('InvokeIn');
    expect(responseModels(invoke.op).map((r) => r.code)).toEqual(expect.arrayContaining(['200', '403', '422', '502']));
    const list = flattenOperations(doc).find((o) => o.path === '/v1/tools' && o.method === 'GET')!;
    expect(responseModels(list.op)[0]).toEqual({ code: '200', model: 'list[ToolSummaryOut]' });
    expect(requestModelName(list.op)).toBeNull();
  });

  it('groups by tag in document order and filters by text', () => {
    const groups = groupByTag(flattenOperations(doc), (doc.tags ?? []).map((t) => t.name));
    expect(groups.map(([tag]) => tag)).toEqual(['health', 'tools', 'agent', 'manifest', 'audit']);
    expect(filterOperations(flattenOperations(doc), 'calls')).toHaveLength(1);
  });
});
