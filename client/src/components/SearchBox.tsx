import { SearchIcon } from './Icons';

interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

export default function SearchBox({ value, onChange, placeholder }: SearchBoxProps) {
  return (
    <div className="relative min-w-0 flex-[1_1_300px]">
      <SearchIcon size={14} className="pointer-events-none absolute top-1/2 left-[11px] -translate-y-1/2 text-pencil" />
      <label htmlFor="search" className="sr-only">
        Rechercher
      </label>
      <input
        id="search"
        type="search"
        maxLength={100}
        className="input pl-[33px]"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
