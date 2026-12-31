import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';

export function NotFoundPage() {
  return (
    <div className="card enter">
      <EmptyState icon="about" title="Page not found" text="This route is not in the menu." />
      <p style={{ textAlign: 'center' }}>
        <Link to="/" className="btn btn-primary">Back to the overview</Link>
      </p>
    </div>
  );
}
