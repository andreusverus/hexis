import { useEffect } from "react";
import { DateNav } from "./components/DateNav";
import { DrawerShell } from "./components/DrawerShell";
import { EntryTree } from "./components/EntryTree";
import { QuickInputBar } from "./components/QuickInputBar";
import { UndoToast } from "./components/UndoToast";
import { countTreeTasks } from "./lib/entryReorder";
import { useHexisStore } from "./stores/useHexisStore";

export function App() {
  const tree = useHexisStore((s) => s.tree);

  useEffect(() => {
    void useHexisStore.getState().init().catch((e) => console.error("Hexis init failed", e));
  }, []);

  const stats = countTreeTasks(tree);

  return (
    <DrawerShell
      headerCenter={<DateNav />}
      footer={
        <>
          <span>
            {stats.done}/{stats.total} tasks
          </span>
          <span>Alt+Q</span>
        </>
      }
    >
      <EntryTree />
      <UndoToast />
      <QuickInputBar />
    </DrawerShell>
  );
}
