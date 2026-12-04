// The player library is a separate script in the packaged app (see vite.config.ts): fetched the first time
// something is played. It shares the app's React, handed over on `window` before it runs.
import * as React from "react";
import * as ReactDOM from "react-dom";
import * as jsx from "react/jsx-runtime";

let loading: Promise<void> | undefined;

export function loadVidstack(): Promise<void> {
  if (import.meta.env.DEV) return Promise.resolve(); // the dev server bundles it with the app
  return (loading ??= new Promise<void>((resolve, reject) => {
    Object.assign(window, {React, ReactDOM, ReactJSXRuntime: jsx});
    const script = document.createElement("script");
    script.src = "./vidstack.js";
    script.onload = () => resolve();
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(new Error("The player could not be loaded."));
    };
    document.head.appendChild(script);
  }));
}
