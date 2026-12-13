import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Page } from '@/types/api';
import { Button } from './Button';

export function Pagination({ data, onPage }: { data: Pick<Page<unknown>, 'page' | 'totalPages' | 'totalElements' | 'size' | 'hasNext' | 'hasPrevious'>; onPage: (p: number) => void }) {
  if (data.totalElements === 0) return null;
  const from = data.page * data.size + 1;
  const to = Math.min(data.totalElements, (data.page + 1) * data.size);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-xs text-muted">
        Showing <span className="font-semibold text-ink">{from}</span> to <span className="font-semibold text-ink">{to}</span> of{' '}
        <span className="font-semibold text-ink">{data.totalElements}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={!data.hasPrevious} onClick={() => onPage(data.page - 1)}>
          Previous
        </Button>
        <span className="text-xs text-muted">
          Page {data.page + 1} of {Math.max(1, data.totalPages)}
        </span>
        <Button variant="secondary" size="sm" disabled={!data.hasNext} onClick={() => onPage(data.page + 1)}>
          Next
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
