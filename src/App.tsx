import { useEffect } from "react";
import { DrawerShell } from "./components/DrawerShell";
import { useHexisStore } from "./stores/useHexisStore";

export function App() {
  useEffect(() => {
    void useHexisStore.getState().init().catch((e) => console.error("Hexis init failed", e));
  }, []);
  return <DrawerShell />;
}
