import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import { PillApp } from "./components/PillApp";

const pillRootEl = document.getElementById("pill-root");
if (pillRootEl) {
  createRoot(pillRootEl).render(
    <StrictMode>
      <PillApp />
    </StrictMode>,
  );
}
