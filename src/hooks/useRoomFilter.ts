import { useMemo } from "react";
import type { LatestReading } from "@/lib/queries";
import { roomOptionsFromLatest, filterLatestByRoom, type RoomOption } from "@/lib/room-options";

/**
 * Hook to generate room filter options and filter readings based on the selected room.
 *
 * @param latest - An array of the latest readings.
 * @param roomId - The ID of the currently selected room, or null to show all readings.
 * @returns An object containing the available room options and the filtered list of readings.
 */
export function useRoomFilter<T extends LatestReading>(
  latest: T[],
  roomId: number | null,
): { roomOptions: RoomOption[]; visibleLatest: T[] } {
  const roomOptions = useMemo(() => {
    return roomOptionsFromLatest(latest);
  }, [latest]);

  const visibleLatest = useMemo(() => {
    return filterLatestByRoom(latest, roomId);
  }, [latest, roomId]);

  return { roomOptions, visibleLatest };
}
