import { createRoot } from "react-dom/client";
import { Storefront } from "./Shop";
import type { Shop } from "../../../../api/src/modules/m30/model";
const shop = JSON.parse(
  document.getElementById("inventory")!.textContent!,
) as Shop;
createRoot(document.getElementById("root")!).render(
  <main className="standalone">
    <Storefront s={shop} portable />
  </main>,
);
