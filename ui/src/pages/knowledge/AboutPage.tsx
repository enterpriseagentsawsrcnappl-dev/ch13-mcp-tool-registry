import { CRITERIA, IMPLEMENTED, NOT_EXERCISED, PRD_PATH, PURPOSE } from '../../content/about';
import { Card, PageHeader, StatusPill } from '../../components/ui';
import { Icon } from '../../components/icons';

export function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="Knowledge Base"
        title="About this project"
        subtitle="What the project is for, what it implements, what it does not exercise, and how it measures against the PRD."
      />

      <div className="grid-2">
        <Card title="Purpose" delay={0}>
          <p>{PURPOSE}</p>
          <p className="small muted" style={{ marginTop: 10 }}>
            PRD: <code>{PRD_PATH}</code>
          </p>
          <p className="small muted">Repository README: the PRD link and the run instructions are in README.md at the project root.</p>
        </Card>

        <Card title="What is implemented" delay={80}>
          <ul className="list" style={{ listStyle: 'none', padding: 0 }}>
            {IMPLEMENTED.map((line) => (
              <li key={line} className="row" style={{ alignItems: 'flex-start', marginBottom: 8 }}>
                <span className="pill-good" aria-hidden="true" style={{ borderRadius: '50%', padding: 2 }}>
                  <Icon name="check" size={14} />
                </span>
                <span className="small">{line}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div style={{ marginTop: 16 }}>
        <Card title="What is not exercised" delay={160} aside={<span className="small muted">quoted from README.md</span>}>
          <p className="small muted">These need AWS or a live server, or are not run in this build:</p>
          <ul className="list" style={{ paddingLeft: 18 }}>
            {NOT_EXERCISED.map((line) => (
              <li key={line} className="small" style={{ marginBottom: 6 }}>{line}</li>
            ))}
          </ul>
        </Card>
      </div>

      <div style={{ marginTop: 16 }}>
        <Card title="PRD acceptance criteria (section 8)" delay={240}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Id</th>
                  <th scope="col">Criterion</th>
                  <th scope="col">Status</th>
                  <th scope="col">Evidence</th>
                </tr>
              </thead>
              <tbody>
                {CRITERIA.map((c) => (
                  <tr key={c.id}>
                    <td><code>{c.id}</code></td>
                    <td className="small">{c.criterion}</td>
                    <td>
                      {c.status === 'Met offline' ? (
                        <StatusPill status="ok" label="Met offline" />
                      ) : (
                        <StatusPill status="pending" label="Not run" />
                      )}
                    </td>
                    <td className="small">{c.evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
