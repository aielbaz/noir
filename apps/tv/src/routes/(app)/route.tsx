import {useEffect} from "react";
import {createFileRoute, Outlet, useRouterState} from "@tanstack/react-router";
import Navbar from "../../components/navbar";
import {FocusScope, sendFocus} from "../../components/focusable";
import {KEY, codeOf, isArrow} from "../../utils/keys";

export const Route = createFileRoute("/(app)")({
  component: RouteComponent,
});

function RouteComponent() {
  const pathname = useRouterState({select: state => state.location.pathname});

  // While a page is still loading nothing on it can take focus, so an arrow key
  // would do nothing at all. Let it open the rail instead. The same goes for OK, and for whatever else
  // leaves nothing focused: the remote must never go dead.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const code = codeOf(e);
      if ((!isArrow(code) && code !== KEY.enter) || pathname === "/login")
        return;
      const lost = () =>
        !document.activeElement || document.activeElement === document.body;
      if (!lost()) return;
      e.preventDefault();
      sendFocus("nav");
      // The navigation library does nothing if it believes the menu has the focus already.
      if (lost())
        document
          .querySelector<HTMLElement>(
            '[data-nav][aria-current="page"], [data-nav]',
          )
          ?.focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [pathname]);

  return (
    <>
      {pathname !== "/login" && <Navbar />}
      <main className={pathname === "/login" ? undefined : "pl-28"}>
        {/* Named scope so the rail can hand focus back to wherever you were. */}
        <FocusScope focusKey="content" focusWhen={false}>
          <Outlet />
        </FocusScope>
      </main>
    </>
  );
}
