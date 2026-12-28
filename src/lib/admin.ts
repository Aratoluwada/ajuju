import { call } from "@/lib/rooms";

export type AdminOverview = {
  players: number;
  newPlayers: number;
  games: number;
  reports: { id: string; name: string; username: string | null; avatar: number; reporters: number; latest: string; reasons: string[] }[];
  errors: { id: string; message: string; page: string; browser: string; times: number; lastSeen: string }[];
};

export const isAdmin = () => call<boolean>("is_admin", {});
/** Null for everyone who isn't an admin. */
export const getOverview = () => call<AdminOverview | null>("admin_overview", {});
export const closeReports = (user: string, resetName: boolean) => call<AdminOverview>("admin_close_reports", { p_user: user, p_reset_name: resetName });
export const clearError = (id: string) => call<AdminOverview>("admin_clear_error", { p_id: id });
