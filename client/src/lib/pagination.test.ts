import { describe, expect, it } from 'vitest';
import { pageItems } from './pagination';

describe('pageItems', () => {
  it.each([
    [1, 50, '1 2 3 4 5 … 50'],
    [4, 50, '1 2 3 4 5 … 50'],
    [5, 50, '1 … 4 5 6 … 50'],
    [47, 50, '1 … 46 47 48 49 50'],
    [50, 50, '1 … 46 47 48 49 50'],
    [4, 7, '1 2 3 4 5 6 7'],
    [4, 8, '1 2 3 4 5 … 8'],
    [5, 8, '1 … 4 5 6 7 8'],
  ])('shows page %i of %i as "%s"', (page, totalPages, expected) => {
    expect(pageItems(page, totalPages).join(' ')).toBe(expected);
  });
});
