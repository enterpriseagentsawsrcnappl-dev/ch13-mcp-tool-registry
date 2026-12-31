import { useState } from 'react';
import { GLOSSARY } from '../../content/glossary';
import { Card, EmptyState, PageHeader } from '../../components/ui';

export function GlossaryPage() {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const items = GLOSSARY.filter((g) => !q || `${g.term} ${g.definition} ${g.where}`.toLowerCase().includes(q));

  return (
    <>
      <PageHeader
        eyebrow="Knowledge Base"
        title="Term glossary"
        subtitle={`${GLOSSARY.length} terms from this project. Each one shows where it appears in the code.`}
      />
      <div className="search-box" style={{ maxWidth: 420, marginBottom: 14 }}>
        <label htmlFor="glossary-search" className="sr-only">Search terms</label>
        <input id="glossary-search" type="search" placeholder="Search terms, definitions or files" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {items.length === 0 && <EmptyState icon="glossary" title="No matching term" text="Clear the search to see all terms." />}
      <div className="grid-2">
        {items.map((g, i) => (
          <Card key={g.term} delay={Math.min(i * 30, 400)} className="term">
            <h3>{g.term}</h3>
            <p className="small">{g.definition}</p>
            <p className="small muted">
              <strong>Where:</strong> <code>{g.where}</code>
            </p>
          </Card>
        ))}
      </div>
    </>
  );
}
