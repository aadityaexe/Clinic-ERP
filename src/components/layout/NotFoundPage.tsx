import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAppSelector } from '@/app/hooks';
import { ROLE_CONFIG } from '@/permissions/permissions';
import { Card } from '@/components/common';

export const NotFoundPage: React.FC = () => {
  const user = useAppSelector((s) => s.auth.currentUser);
  const home = user ? ROLE_CONFIG[user.role].defaultRoute : '/login';

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <Card className="max-w-md text-center space-y-4 ambient-spotlight" padding="xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-mint-100 text-mint-700 border border-mint-200/80">
          <Compass className="h-6 w-6" />
        </div>
        <h1 className="text-display font-bold text-ink-950">Page not found</h1>
        <p className="text-body text-text-secondary">
          The requested screen does not exist or may have moved.
        </p>
        <Link
          to={home}
          className="inline-flex h-10 items-center justify-center rounded-full bg-ink-950 px-6 text-caption font-semibold text-white hover:bg-ink-800 transition-colors"
        >
          Go to workspace
        </Link>
      </Card>
    </div>
  );
};
