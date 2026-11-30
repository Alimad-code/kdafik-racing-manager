import { createContext, useContext } from "react";

export const BroadcastRouteReadyContext = createContext(true);

export function useBroadcastRouteReady() {
  return useContext(BroadcastRouteReadyContext);
}
