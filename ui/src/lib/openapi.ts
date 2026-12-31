import type { OpenApiDocument, OpenApiMediaType, OpenApiOperation, OpenApiSchema } from '../api/types';

export const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

export interface FlatOperation {
  method: string;
  path: string;
  tag: string;
  op: OpenApiOperation;
}

/** Flattens paths x methods into one list. Each operation keeps its first tag (or "Other"). */
export function flattenOperations(doc: OpenApiDocument): FlatOperation[] {
  const out: FlatOperation[] = [];
  for (const [path, methods] of Object.entries(doc.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      const op = methods[method];
      if (!op) continue;
      out.push({ method: method.toUpperCase(), path, tag: op.tags?.[0] ?? 'Other', op });
    }
  }
  return out;
}

/** Groups operations by tag, keeping the document's tag order where possible. */
export function groupByTag(items: FlatOperation[], tagOrder: string[] = []): [string, FlatOperation[]][] {
  const map = new Map<string, FlatOperation[]>();
  for (const item of items) map.set(item.tag, [...(map.get(item.tag) ?? []), item]);
  const ordered = [...tagOrder.filter((t) => map.has(t)), ...[...map.keys()].filter((t) => !tagOrder.includes(t))];
  return ordered.map((t) => [t, map.get(t) ?? []]);
}

/** Case-insensitive search across method, path, summary, description and tag. */
export function filterOperations(items: FlatOperation[], query: string): FlatOperation[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((i) =>
    `${i.method} ${i.path} ${i.op.summary ?? ''} ${i.op.description ?? ''} ${i.tag}`.toLowerCase().includes(q),
  );
}

/** Readable name of a schema: the model name for a $ref, "list[Model]" for arrays. */
export function schemaLabel(schema: OpenApiSchema | undefined): string | null {
  if (!schema) return null;
  if (schema.$ref) return schema.$ref.split('/').pop() ?? null;
  if (schema.type === 'array') return `list[${schemaLabel(schema.items) ?? 'any'}]`;
  return schema.type ?? 'object';
}

function jsonMedia(content: Record<string, OpenApiMediaType> | undefined): OpenApiMediaType | undefined {
  if (!content) return undefined;
  return content['application/json'] ?? Object.values(content)[0];
}

/** Request body model name, or null when the operation takes no body. */
export function requestModelName(op: OpenApiOperation): string | null {
  return schemaLabel(jsonMedia(op.requestBody?.content)?.schema);
}

/** Each response code with its model name (or the response description when it has no body). */
export function responseModels(op: OpenApiOperation): { code: string; model: string }[] {
  return Object.entries(op.responses ?? {}).map(([code, r]) => ({
    code,
    model: schemaLabel(jsonMedia(r.content)?.schema) ?? r.description ?? '',
  }));
}
