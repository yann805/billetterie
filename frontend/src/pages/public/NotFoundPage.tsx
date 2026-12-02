import { Link } from 'react-router-dom';
import { Home, Search } from 'lucide-react';
import { Button } from '../../components/ui';

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-50 px-4">
      <div className="text-center max-w-md">
        <p className="text-8xl font-bold text-brand-600 font-display">404</p>
        <h1 className="mt-4 text-2xl font-bold text-ink-900">Page introuvable</h1>
        <p className="mt-2 text-ink-500">
          La page que vous recherchez n’existe pas ou a été déplacée.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/"><Button icon={<Home className="h-4 w-4" />}>Retour à l’accueil</Button></Link>
          <Link to="/events"><Button variant="secondary" icon={<Search className="h-4 w-4" />}>Voir les événements</Button></Link>
        </div>
      </div>
    </div>
  );
}
