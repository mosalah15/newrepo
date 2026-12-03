import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { InstallerApp } from "./components/InstallerApp";
import { StandalonePopupApp } from "./components/StandalonePopupApp";
import { initDesktopBridge } from "./bridge/tauriAdapter";
import "./index.css";

const searchParams =
  typeof window !== "undefined"
    ? new URLSearchParams(window.location.search)
    : new URLSearchParams();
const isInstallerMode = searchParams.get("installer") === "1";
const popupParam = searchParams.get("popup");
const popupKind =
  popupParam === "mini" ||
  popupParam === "start" ||
  popupParam === "complete" ||
  popupParam === "progress"
    ? popupParam
    : null;

if (isInstallerMode) {
  createRoot(document.getElementById("root")!).render(<InstallerApp />);
} else {
  initDesktopBridge()
    .catch(() => {})
    .finally(() => {
      createRoot(document.getElementById("root")!).render(
        popupKind ? <StandalonePopupApp kind={popupKind} /> : <App />
      );
    });
}
