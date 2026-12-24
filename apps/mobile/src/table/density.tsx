import { type ReactNode, createContext, useContext } from "react";

const CompactContext = createContext(false);

/** Tells everything on the table whether to use its short-screen layout. */
export function CompactTable({
  compact,
  children,
}: {
  readonly compact: boolean;
  readonly children: ReactNode;
}) {
  return <CompactContext value={compact}>{children}</CompactContext>;
}

/** Whether the table is too short for its full layout (`isCompactTable`). */
export function useCompactTable(): boolean {
  return useContext(CompactContext);
}
