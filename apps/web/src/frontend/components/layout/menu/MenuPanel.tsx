"use client";

import { MenuDesktop } from "@/frontend/components/layout/menu/MenuDesktop";
import { MenuMobile } from "@/frontend/components/layout/menu/MenuMobile";
import type { MenuPanelProps } from "@/frontend/components/layout/menu/menuShared";
import { useMediaQuery } from "@/frontend/lib/useMediaQuery";

/** What sits inside the menu dialog: the desktop layout from md up, the phone layout below. */
export function MenuPanel(props: MenuPanelProps) {
  const desktop = useMediaQuery("(min-width: 48rem)");
  return desktop ? <MenuDesktop {...props} /> : <MenuMobile {...props} />;
}
