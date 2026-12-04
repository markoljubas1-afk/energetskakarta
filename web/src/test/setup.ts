import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

import { installPopover, resetPopovers } from "./popover";

installPopover();

afterEach(() => {
  cleanup();
  resetPopovers();
  window.history.replaceState(null, "", "/");
});

// jsdom has no matchMedia; tests run as a light, wide screen. A plain function (not vi.fn) so that
// `restoreMocks` cannot reset it between tests.
Object.defineProperty(window, "matchMedia", {
  writable: true,
  configurable: true,
  value: (query: string): MediaQueryList =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      // the old pair is still called by libraries written for older browsers: the stub answers it too
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- a stub of the browser's API, not a use of it
      addListener: () => undefined,
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- as above
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList,
});

// Tests are automation: like Playwright's browsers they get the map without the first-visit intro
// (app/intro.ts). The intro's own tests switch this off.
Object.defineProperty(navigator, "webdriver", { configurable: true, get: () => true });
