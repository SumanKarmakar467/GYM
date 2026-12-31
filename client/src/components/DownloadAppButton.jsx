import { useRef } from "react";
import { Download, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

export default function DownloadAppButton() {
  const dialog = useRef(null);
  const { status, install } = usePWAInstall();
  const ios = typeof navigator !== "undefined" && (/iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  if (status === "installed") return null;
  return (
    <>
      <button type="button" className="download-app" aria-label="Download app"
        disabled={status === "prompting"}
        onClick={async () => {
          if (!(await install())) dialog.current?.showModal();
        }}>
        <Download size={17} aria-hidden="true" />
        <span>Download app</span>
      </button>
      <dialog ref={dialog} className="install-guide" aria-label="Install GymForge">
        <button type="button" aria-label="Close instructions" onClick={() => dialog.current.close()}>
          <X size={20} />
        </button>
        <img src="/icons/icon-96.png" width="56" height="56" alt="" />
        <h2>Install GymForge</h2>
        {ios ? (
          <p>Open GymForge in Safari. Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong> and confirm with <strong>Add</strong>.</p>
        ) : (
          <p>Open this site in Chrome or Edge. In the browser menu, choose <strong>Install GymForge</strong>, <strong>Install app</strong> or <strong>Add to Home screen</strong> if available.</p>
        )}
        <small>Already installed? Open GymForge from your apps. An internet connection is required for your account.</small>
      </dialog>
    </>
  );
}
