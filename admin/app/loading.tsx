import { LoadingSpinner } from '@/components/LoadingSpinner';

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center py-12">
      <LoadingSpinner size="lg" label="Loading..." />
    </div>
  );
}
