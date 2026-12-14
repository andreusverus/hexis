import { DrawerShell } from "./components/DrawerShell";

export function App() {
  return (
    <DrawerShell>
      <div className="flex flex-1 items-center justify-center text-text-muted">
        <span className="font-mono text-[11px]">Ready</span>
      </div>
    </DrawerShell>
  );
}
