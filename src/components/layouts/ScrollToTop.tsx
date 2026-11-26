import { useLayoutEffect, useRef } from "react";
import {
  useLocation,
  useNavigationType,
} from "react-router-dom";

/**
 * Starts each page at the top.
 *
 * React Router keeps the scroll position when the
 * route changes, so opening a product from the
 * bottom of a long listing -- or a related product
 * from the bottom of another product page -- lands
 * the customer partway down the new page.
 *
 * Only a change of path scrolls. Filtering or
 * searching changes the query string and must not
 * throw the customer back up the page. Back and
 * forward navigation is left to the browser, and a
 * link to an anchor is left to the anchor.
 */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();

  const navigationType = useNavigationType();

  const previousPath = useRef(pathname);

  useLayoutEffect(() => {
    // The navigation type and hash change with the query
    // string too, so the path itself is what is compared.
    if (previousPath.current === pathname) return;

    previousPath.current = pathname;

    if (navigationType === "POP" || hash) return;

    window.scrollTo(0, 0);
  }, [pathname, hash, navigationType]);

  return null;
}
