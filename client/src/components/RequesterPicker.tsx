import { useState, type Ref } from 'react';
import { useCombobox } from 'downshift';
import { CloseIcon } from './Icons';
import { getErrorMessage } from '../lib/api/client';
import { useCustomerSearch } from '../lib/hooks/useCustomers';
import { useDebounce } from '../lib/hooks/useDebounce';
import type { Customer, Requester } from '../types';

const CREATE = 'create';
type Option = Customer | typeof CREATE;

interface SearchProps {
  id: string;
  invalid: boolean;
  describedBy?: string;
  autoFocus: boolean;
  ref?: Ref<HTMLInputElement>;
  onPick: (customer: Customer) => void;
  onCreate: (name: string) => void;
}

function CustomerSearch({ id, invalid, describedBy, autoFocus, ref, onPick, onCreate }: SearchProps) {
  const [text, setText] = useState('');
  const typed = text.trim();
  const search = useDebounce(typed);
  const { data, error, isError, isFetching, isPending } = useCustomerSearch(search);
  const customers = data?.data ?? [];
  const waiting = typed !== search || isFetching || isPending;
  const options: Option[] = [...customers, CREATE];

  const { isOpen, highlightedIndex, getInputProps, getMenuProps, getItemProps } = useCombobox<Option>({
    items: options,
    inputId: id,
    labelId: `${id}-label`,
    selectedItem: null,
    itemToString: (option) => (option === null || option === CREATE ? text : option.name),
    // Old results stay visible but cannot be picked: they may move when the new ones arrive.
    isItemDisabled: () => waiting,
    onInputValueChange: ({ inputValue }) => setText(inputValue),
    onSelectedItemChange: ({ selectedItem }) => {
      if (selectedItem === CREATE) onCreate(typed);
      else if (selectedItem) onPick(selectedItem);
    },
    stateReducer: (state, { type, changes }) =>
      // By default, leaving the field picks the highlighted option.
      type === useCombobox.stateChangeTypes.InputBlur
        ? { ...state, isOpen: false, highlightedIndex: -1 }
        : { ...changes, isOpen: !!changes.isOpen && !!changes.inputValue?.trim() },
  });

  let message = null;
  if (isError) message = getErrorMessage(error);
  else if (customers.length === 0) message = waiting ? 'Recherche en cours' : 'Aucun client trouvé';

  return (
    <div className="relative">
      <input
        // eslint-disable-next-line react-hooks/refs -- Downshift attaches this ref, it never reads it during render
        {...getInputProps({
          ref,
          onKeyDown: (event) => {
            if (event.key === 'Enter') event.preventDefault();
          },
        })}
        className="input"
        placeholder="Nom, email, téléphone ou entreprise"
        maxLength={100}
        autoFocus={autoFocus}
        aria-invalid={invalid}
        aria-describedby={describedBy}
      />
      <div
        hidden={!isOpen}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-72 overflow-y-auto rounded border-[1.5px] border-ink bg-card shadow-ink"
      >
        <p role="status" className={message ? 'px-3 py-2 text-[13px] text-pencil' : 'sr-only'}>
          {message}
        </p>
        <ul {...getMenuProps()}>
          {isOpen &&
            options.map((option, index) => (
              <li
                key={option === CREATE ? CREATE : option.id}
                {...getItemProps({ item: option, index })}
                className={`cursor-pointer px-3 py-2 text-[13px] aria-disabled:opacity-60 ${
                  index === highlightedIndex ? 'bg-tint' : ''
                }`}
              >
                {option === CREATE ? (
                  <span className="font-semibold text-main-text">+ Créer « {typed} »</span>
                ) : (
                  <>
                    <span className="block font-semibold">{option.name}</span>
                    <span className="block text-xs text-pencil">
                      {[option.company?.name, option.email ?? option.phone].filter(Boolean).join(' · ')}
                    </span>
                  </>
                )}
              </li>
            ))}
        </ul>
      </div>
    </div>
  );
}

interface RequesterPickerProps {
  id: string;
  value: Requester | null;
  onChange: (requester: Requester | null) => void;
  onCreate: (name: string) => void;
  invalid: boolean;
  describedBy?: string;
  ref?: Ref<HTMLInputElement>;
}

export default function RequesterPicker({ value, onChange, onCreate, ...input }: RequesterPickerProps) {
  // The input and the chip replace each other, so the new one takes the focus.
  const [used, setUsed] = useState(false);

  if (value) {
    return (
      <div role="group" aria-labelledby={`${input.id}-label`} className="input flex items-center justify-between gap-2">
        <span className="min-w-0 truncate">
          <span className="font-semibold">{value.name}</span>
          {value.company && <span className="text-pencil"> · {value.company.name}</span>}
        </span>
        <button
          type="button"
          className="cursor-pointer p-1"
          aria-label={`Retirer ${value.name}`}
          autoFocus={used}
          onClick={() => {
            setUsed(true);
            onChange(null);
          }}
        >
          <CloseIcon />
        </button>
      </div>
    );
  }

  return (
    <CustomerSearch
      {...input}
      autoFocus={used}
      onPick={(customer) => {
        setUsed(true);
        onChange(customer);
      }}
      onCreate={(name) => {
        setUsed(true);
        onCreate(name);
      }}
    />
  );
}
