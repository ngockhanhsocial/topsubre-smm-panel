import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Root element with id 'root' not found in HTML");
}

const clearStaleBrowserCaches = () => {
  try {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((reg) => reg.unregister()))
        .catch(() => {});
    }

    if ("caches" in window) {
      caches
        .keys()
        .then((keys) => keys.forEach((key) => caches.delete(key)))
        .catch(() => {});
    }
  } catch (error) {
    console.warn("Failed to clear browser caches:", error);
  }
};

clearStaleBrowserCaches();

// Show loading state
root.innerHTML = `
  <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:system-ui,sans-serif;padding:24px;background:#f8f9fa">
    <div style="text-align:center;max-width:420px">
      <div style="width:34px;height:34px;margin:0 auto 14px;border:3px solid #dbeafe;border-top-color:#3b82f6;border-radius:999px;animation:app-spin .8s linear infinite"></div>
      <p style="font-size:14px;color:#666;margin:0">Đang khởi động hệ thống...</p>
    </div>
  </div>
  <style>@keyframes app-spin{to{transform:rotate(360deg)}}</style>`;

// Clear and render app
root.innerHTML = "";
createRoot(root).render(<App />);
