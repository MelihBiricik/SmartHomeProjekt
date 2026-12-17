import type { LatestReading } from "@/lib/queries";
import { groupTilesByRoom } from "@/lib/chart-data";

/**
 * Represents a room option with its ID and name.
 */
export type RoomOption = {
  roomId: number;
  roomName: string | null;
};

/**
 * Converts latest readings into room options by grouping them and filtering out null room IDs.
 * @param latest - Array of latest readings
 * @returns Array of room options
 */
export function roomOptionsFromLatest(latest: LatestReading[]): RoomOption[] {
  return groupTilesByRoom(latest).flatMap((group) =>
    group.roomId === null ? [] : [{ roomId: group.roomId, roomName: group.roomName }],
  );
}

/**
 * Filters latest readings by room ID.
 * @param latest - Array of latest readings
 * @param roomId - Room ID to filter by, or null to return all readings
 * @returns Filtered array of latest readings
 */
export function filterLatestByRoom<T extends LatestReading>(
  latest: T[],
  roomId: number | null,
): T[] {
  if (roomId === null) {
    return latest;
  }
  return latest.filter((reading) => reading.roomId === roomId);
}
