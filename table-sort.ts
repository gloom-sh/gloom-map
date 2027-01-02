import { usePaneFooter } from "gloomberb/components";
import { cycleSortPreference, nextHeaderSort, type SortDirection, type SortPreference } from "gloomberb/utils";

/** Only visible, sortable columns participate in keyboard navigation. */
export function useMapTableSort<Id extends string>(
  enabled: boolean,
  columns: readonly Id[],
  sort: SortPreference<Id>,
  setSort: (next: SortPreference<Id>) => void,
  firstDirection?: (id: Id) => SortDirection,
) {
  const sortable = (id: string): id is Id => columns.some((column) => column === id);
  const reset: SortPreference<Id> = { columnId: null, direction: "asc" };
  const cycle = (step: 1 | -1) => setSort(cycleSortPreference(columns, sort, step, { allowUnsorted: true }));
  usePaneFooter("map:sort-keys", () => enabled ? {
    keys: [
      { id: "sort-previous", key: "[", navigationAction: "prev-item", label: "Previous Sort Column", onPress: () => cycle(-1) },
      { id: "sort-next", key: "]", navigationAction: "next-item", label: "Next Sort Column", onPress: () => cycle(1) },
    ],
  } : null, [enabled, columns, sort, setSort]);

  return {
    sortColumnId: sort.columnId,
    sortDirection: sort.direction,
    isColumnSortable: (column: { id: string }) => sortable(column.id),
    onHeaderClick: (columnId: string) => {
      if (sortable(columnId)) setSort(nextHeaderSort(sort, columnId, { firstDirection, resetTo: reset }));
    },
    onSortChange: (columnId: string, direction: SortDirection) => {
      if (columnId === sort.columnId) setSort({ ...sort, direction });
      else if (sortable(columnId)) setSort({ columnId, direction });
    },
    onClearSort: () => setSort(reset),
  };
}
