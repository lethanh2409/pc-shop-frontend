"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * False while the server's HTML is being hydrated, true right after.
 *
 * A Suspense boundary can hydrate after the providers have already read the session or
 * localStorage. A component inside one that depends on them must first render what the server
 * rendered: otherwise React throws the HTML away, or keeps attributes such as `disabled` as the
 * server wrote them.
 */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);
