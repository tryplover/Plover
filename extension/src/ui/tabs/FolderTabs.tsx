import { joinClasses } from "@/ui/join-classes";
import { TabList, type TabListProps } from "./TabList";

export type FolderTabsProps<T extends string> = Omit<
  TabListProps<T>,
  "tabClassName"
>;

export function FolderTabs<T extends string>({
  className,
  ...rest
}: FolderTabsProps<T>) {
  return (
    <TabList
      {...rest}
      className={joinClasses("plover-tabs", className)}
      tabClassName="plover-tab"
    />
  );
}
