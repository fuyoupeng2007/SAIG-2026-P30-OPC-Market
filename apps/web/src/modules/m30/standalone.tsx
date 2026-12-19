import { createRoot } from "react-dom/client";
import { Studio } from "./Studio";
import { ShopPage } from "./Shop";
import "../../style.css";
import "../../shared/window.css";
const slug = location.pathname.match(/^\/s\/30\/shop\/([\w-]+)\/?$/)?.[1];
createRoot(document.getElementById("root")!).render(
  slug ? <ShopPage slug={slug} /> : <Studio />,
);
