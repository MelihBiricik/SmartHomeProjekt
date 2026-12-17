"use client";

import { useTranslations } from "next-intl";
import type { RoomOption } from "@/lib/room-options";

interface RoomSelectProps {
  roomId: number | null;
  roomOptions: RoomOption[];
  onChange: (id: number | null) => void;
}

export function RoomSelect({ roomId, roomOptions, onChange }: RoomSelectProps) {
  const t = useTranslations("Readings");

  return (
    <select
      aria-label={t("roomLabel")}
      value={roomId ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
    >
      <option value="">{t("allRooms")}</option>
      {roomOptions.map((option) => (
        <option key={option.roomId} value={option.roomId}>
          {option.roomName ?? t("noRoom")}
        </option>
      ))}
    </select>
  );
}
