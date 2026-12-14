export type RoomStatus = "lobby" | "active" | "finished" | "expired";

export type RoomMember = {
  userId: string;
  displayName: string;
  role: "host" | "player";
  isReady: boolean;
  joinedAt: string;
  reconnectUntil: string | null;
};

export type RoomSummary = {
  id: string;
  code: string;
  status: RoomStatus;
  hostUserId: string;
  selectedGame: string | null;
  maxPlayers: number;
  createdAt: string;
  expiresAt: string;
  members: RoomMember[];
};

export const ROOM_RULES = {
  codeLength: 6,
  minPlayers: 2,
  maxPlayers: 8,
  unstartedExpiryMinutes: 15,
  reconnectGraceSeconds: 30,
  finishedRoomRetentionMinutes: 10,
  readyCountdownSeconds: 60,
} as const;
