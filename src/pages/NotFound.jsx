import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/Feedback';
import { useDocumentTitle } from '../utils/hooks';

export default function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className="card">
      <EmptyState icon={Compass} title="Page not found" description="The address may be mistyped, or the page has moved." action={<Link to="/" className="btn-primary">Go to overview</Link>} />
    </div>
  );
}
