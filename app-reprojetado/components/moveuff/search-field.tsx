"use client";

import { SearchIcon } from "@/components/foundations/icons";
import { Input } from "@/components/base/input/input";
import { cx } from "@/utils/cx";

export function SearchField({
  value,
  onChange,
  placeholder,
  "aria-label": ariaLabel,
  className,
  studyId,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  "aria-label": string;
  className?: string;
  studyId?: string;
}) {
  return (
    <Input
      type="search"
      aria-label={ariaLabel}
      leadingIcon={SearchIcon}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      className={cx("w-64 max-md:w-full", className)}
      data-study-id={studyId}
    />
  );
}
