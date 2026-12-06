import { ArrowUpIcon } from "@/components/foundations/icons";
import { cx } from "@/utils/cx";

type Direction = "ascending" | "descending" | undefined;

function SortLabel({ label, direction }: { label: string; direction: Direction }) {
  return (
    <span className="inline-flex items-center gap-1">
      {label}
      <ArrowUpIcon
        aria-hidden
        className={cx(
          "size-3.5 transition-[transform,opacity] duration-150 ease-out",
          direction ? "opacity-100" : "opacity-0",
          direction === "descending" && "rotate-180",
        )}
      />
    </span>
  );
}

export const sortLabel = (label: string) =>
  function ColumnLabel({ sortDirection }: { sortDirection?: Direction }) {
    return <SortLabel label={label} direction={sortDirection} />;
  };
