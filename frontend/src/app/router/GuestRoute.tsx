import { useEffect, type ReactElement } from "react";
import { Navigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/model/useAuthStore";
import { ROUTES } from "@/shared/constants/routes";

export function GuestRoute({ children }: { children: ReactElement }) {
  const status = useAuthStore((state) => state.status);
  const refresh = useAuthStore((state) => state.refresh);

  useEffect(() => {
    if (useAuthStore.getState().status === "idle") void refresh();
  }, [refresh]);

  if (status === "authenticated") return <Navigate to={ROUTES.home} replace />;
  if (status === "anonymous") return children;

  return (
    <main className="min-h-screen bg-background" aria-busy="true">
      <span className="sr-only">Проверяем сессию.</span>
    </main>
  );
}
