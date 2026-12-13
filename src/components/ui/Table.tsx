import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export function Table({ className, ...rest }: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="overflow-x-auto">
      <table {...rest} className={cn('w-full min-w-[720px] border-collapse text-left text-sm', className)} />
    </div>
  );
}

export function Th({ className, ...rest }: ThHTMLAttributes<HTMLTableCellElement>) {
  return <th {...rest} className={cn('whitespace-nowrap border-b border-line bg-subtle px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-muted first:rounded-tl-xl last:rounded-tr-xl', className)} />;
}

export function Td({ className, ...rest }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td {...rest} className={cn('border-b border-line px-4 py-3 align-middle text-body', className)} />;
}

export function Tr({ className, onClick, ...rest }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      {...rest}
      onClick={onClick}
      className={cn('transition-colors', onClick && 'cursor-pointer hover:bg-subtle', className)}
    />
  );
}
