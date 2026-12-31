import { useMemo, useState } from 'react';
import { api } from '../../api/client';
import type { OpenApiDocument } from '../../api/types';
import { Card, EmptyState, ErrorBanner, PageHeader, Skeleton } from '../../components/ui';
import { Icon } from '../../components/icons';
import { useAsync } from '../../hooks/useAsync';
import {
  filterOperations,
  flattenOperations,
  groupByTag,
  requestModelName,
  responseModels,
  type FlatOperation,
} from '../../lib/openapi';

/** Renders every operation in /openapi.json, grouped by tag. Swagger UI stays at /docs. */
export function ApiReferencePage() {
  const doc = useAsync(() => api<OpenApiDocument>('/openapi.json'), []);
  const [query, setQuery] = useState('');

  const all = useMemo(() => (doc.data ? flattenOperations(doc.data) : []), [doc.data]);
  const groups = useMemo(
    () => (doc.data ? groupByTag(filterOperations(all, query), (doc.data.tags ?? []).map((t) => t.name)) : []),
    [doc, all, query],
  );

  return (
    <>
      <PageHeader
        eyebrow="Developer"
        title="API reference"
        subtitle="Every operation from /openapi.json: method, path, summary, tags, request and response models. The interactive version is Swagger UI."
        actions={
          <>
            <a className="btn btn-primary" href="/docs" target="_blank" rel="noreferrer">
              <Icon name="external" size={16} /> Open Swagger UI
            </a>
            <a className="btn" href="/openapi.json" target="_blank" rel="noreferrer">
              <Icon name="api" size={16} /> Raw openapi.json
            </a>
          </>
        }
      />

      <Card delay={0}>
        {doc.loading && !doc.data ? (
          <Skeleton lines={2} />
        ) : doc.error !== null ? (
          <ErrorBanner error={doc.error} onRetry={doc.reload} />
        ) : doc.data ? (
          <div className="row spread">
            <div>
              <h2>{doc.data.info.title}</h2>
              <p className="small muted">version {doc.data.info.version} · OpenAPI {doc.data.openapi} · {all.length} operations</p>
            </div>
            <div className="search-box" style={{ minWidth: 260, flex: 1, maxWidth: 420 }}>
              <label htmlFor="api-search" className="sr-only">Filter operations</label>
              <input
                id="api-search"
                type="search"
                placeholder="Filter by path, method, summary or tag"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        ) : null}
      </Card>

      {doc.data && groups.length === 0 && <EmptyState icon="api" title="No operations match" text="Clear the filter to see every route." />}

      {groups.map(([tag, items]) => (
        <section key={tag} aria-label={`${tag} operations`} style={{ marginBottom: 8 }}>
          <h2 className="letter-head" style={{ position: 'static' }}>
            {tag} <span className="small muted">({items.length})</span>
          </h2>
          {items.map((item) => (
            <OperationCard key={`${item.method}-${item.path}`} item={item} />
          ))}
        </section>
      ))}
    </>
  );
}

function OperationCard({ item }: { item: FlatOperation }) {
  const { op } = item;
  const request = requestModelName(op);
  const responses = responseModels(op);
  return (
    <article className="card" style={{ padding: 14 }}>
      <div className="row spread" style={{ flexWrap: 'wrap', gap: 8 }}>
        <span className="row">
          <span className={`method method-${item.method.toLowerCase()}`}>{item.method}</span>
          <code>{item.path}</code>
        </span>
        <span className="small">{op.summary ?? ''}</span>
      </div>
      {op.description && <p className="small muted" style={{ marginTop: 8 }}>{op.description}</p>}
      <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
        <span className="small muted">Tags:</span>
        {(op.tags ?? []).map((t) => <span key={t} className="pill pill-info">{t}</span>)}
      </div>
      <p className="small" style={{ marginTop: 8 }}>
        Request model: {request ? <code>{request}</code> : <span className="muted">none</span>}
      </p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
        <span className="small">Responses:</span>
        {responses.map((r) => (
          <span key={r.code} className="pill pill-neutral" title={r.model}>
            {r.code} {r.model && <code>{r.model}</code>}
          </span>
        ))}
      </div>
    </article>
  );
}
