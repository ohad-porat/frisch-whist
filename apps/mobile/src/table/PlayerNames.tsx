import type { Player } from "@frisch-whist/engine";
import { type ReactNode, createContext, useContext } from "react";

import { sideOf } from "../game/table";
import { useI18n } from "../i18n";
import { NO_NAMES, type PlayerNames } from "../names/names";

import { type TableNames, tableName } from "./seatText";

/**
 * The players' names for the game on the table (A-21), so every panel can
 * name players without passing the names down through each component.
 */
const PlayerNamesContext = createContext<TableNames>({
  names: NO_NAMES,
  badges: ["", "", "", ""],
});

export function PlayerNamesProvider({
  names,
  children,
}: {
  readonly names: TableNames;
  readonly children: ReactNode;
}) {
  return <PlayerNamesContext.Provider value={names}>{children}</PlayerNamesContext.Provider>;
}

export function usePlayerNames(): PlayerNames {
  return useContext(PlayerNamesContext).names;
}

/** What each seat's round badge says (A-25a; see `tableNames`). */
export function useSeatBadges(): TableNames["badges"] {
  return useContext(PlayerNamesContext).badges;
}

/** Names players at the table as `viewer` sees them (see `tableName`). */
export function useTableName(): (player: Player, viewer: Player) => string {
  const { t } = useI18n();
  const names = usePlayerNames();
  return (player, viewer) => tableName(t, sideOf(player, viewer), player, names);
}
