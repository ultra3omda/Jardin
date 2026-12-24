/** One page of a list of the school. */
export interface Page<T> {
  items: T[];
  /** How many there are in all, whatever the page. */
  total: number;
}
