import { TOOLS_FRAMEWORKS } from '../../content/tools';
import { Card, PageHeader } from '../../components/ui';

export function ToolsFrameworksPage() {
  return (
    <>
      <PageHeader
        eyebrow="Knowledge Base"
        title="Tools & frameworks"
        subtitle={`${TOOLS_FRAMEWORKS.length} tools, libraries and frameworks this project uses, with the version it declares and its role. Taken from pyproject.toml, ui/package.json, the Dockerfiles and the code.`}
      />
      <div className="grid-3">
        {TOOLS_FRAMEWORKS.map((t, i) => (
          <Card key={t.name} delay={Math.min(i * 25, 400)} className="tool-card">
            <h3>{t.name}</h3>
            <span className="version">{t.version}</span>
            <p className="small">{t.role}</p>
            <p className="small muted">Used in: <code>{t.where}</code></p>
          </Card>
        ))}
      </div>
    </>
  );
}
