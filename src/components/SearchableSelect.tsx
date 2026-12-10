// src/components/SearchableSelect.tsx
// A dropdown you can type into: click it, type part of a name, and the list narrows instantly.
// Used for long lists such as vendors (700+). Looks like the app's other dropdowns, works inside
// react-hook-form's <FormControl>, and only changes how a value is picked, not what is saved.
import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

export interface SearchableOption {
  value: string;
  label: string;
  /** Extra text shown after the label and also searched, e.g. " (no bank details)". */
  hint?: string;
  disabled?: boolean;
}

interface Props extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'onChange'> {
  value?: string | number | null;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
}

export const SearchableSelect = React.forwardRef<HTMLButtonElement, Props>(({
  value, onChange, options, placeholder = 'Select…', searchPlaceholder = 'Type to search…',
  emptyText = 'Nothing found', disabled, className, ...buttonProps
}, ref) => {
  const [open, setOpen] = React.useState(false);
  const current = value === undefined || value === null || value === '' ? '' : String(value);
  const selected = options.find((option) => option.value === current);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          ref={ref}
          type="button"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            'flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm text-black ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
            className,
          )}
          {...buttonProps}
        >
          <span className={cn('truncate text-left', !selected && 'text-muted-foreground')}>
            {selected ? `${selected.label}${selected.hint ?? ''}` : placeholder}
          </span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="p-0 w-[var(--radix-popover-trigger-width)] min-w-[16rem]" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList className="max-h-72">
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  // What the typed text is matched against (cmdk filters on this).
                  value={`${option.label}${option.hint ?? ''} ${option.value}`}
                  disabled={option.disabled}
                  onSelect={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  <Check className={cn('mr-2 h-4 w-4 shrink-0', option.value === current ? 'opacity-100' : 'opacity-0')} />
                  <span className="truncate">{option.label}{option.hint ?? ''}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
});
SearchableSelect.displayName = 'SearchableSelect';

export default SearchableSelect;
