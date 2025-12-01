import { useState } from "react";
import "./App.css";

type RoomMode = "empty" | "personal" | "study";

type Room = {
  id: string;
  name: string;
  capacity: number;
  mode: RoomMode;
  currentOccupancy: number;
  nextStudyReservation?: string;
  reservedSlots: string[];
  occupiedSeats: number[];
};

type Notification = {
  id: number;
  message: string;
};

type MyReservation = {
  id: number;
  roomId: string;
  slots: string[];
  summary: string;
};

type SeatLayout = (number | null)[][];

/** 8인실 U자형 (102,105) */
const LAYOUT_8: SeatLayout = [
  [null, 1, 2, 3, 4, null],
  [5, null, null, null, null, 6],
  [7, null, null, null, null, 8],
];

/** 10인실 U자형 (103,104,203,205,206) */
const LAYOUT_10: SeatLayout = [
  [null, 1, 2, 3, 4, null],
  [5, 6, null, null, 7, 8],
  [9, null, null, null, null, 10],
];

/** 12인실 일자형 (201,202) */
const LAYOUT_12_STRAIGHT: SeatLayout = [
  [1, 2, 3, 4, 5, 6],
  [7, 8, 9, 10, 11, 12],
];

/** 12인실 U자형 (204,207) */
const LAYOUT_12_U: SeatLayout = [
  [null, 1, 2, 3, 4, null],
  [5, 6, null, null, 7, 8],
  [9, 10, null, null, 11, 12],
];

/** 14인실 U자형 (101) */
const LAYOUT_14: SeatLayout = [
  [null, 1, 2, 3, 4, 5, null],
  [6, 7, null, null, null, 8, 9],
  [10, 11, null, null, null, 12, 13],
  [null, 14, null, null, null, null, null],
];

const ROOM_SEAT_LAYOUTS: Record<string, SeatLayout> = {
  "102": LAYOUT_8,
  "105": LAYOUT_8,
  "103": LAYOUT_10,
  "104": LAYOUT_10,
  "203": LAYOUT_10,
  "205": LAYOUT_10,
  "206": LAYOUT_10,
  "201": LAYOUT_12_STRAIGHT,
  "202": LAYOUT_12_STRAIGHT,
  "204": LAYOUT_12_U,
  "207": LAYOUT_12_U,
  "101": LAYOUT_14,
};

const INITIAL_ROOMS: Room[] = [
  { id: "102", name: "102호", capacity: 8, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "105", name: "105호", capacity: 8, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "103", name: "103호", capacity: 10, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "104", name: "104호", capacity: 10, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "203", name: "203호", capacity: 10, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "205", name: "205호", capacity: 10, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "206", name: "206호", capacity: 10, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "201", name: "201호", capacity: 12, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "202", name: "202호", capacity: 12, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "204", name: "204호", capacity: 12, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "207", name: "207호", capacity: 12, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
  { id: "101", name: "101호", capacity: 14, mode: "empty", currentOccupancy: 0, reservedSlots: [], occupiedSeats: [] },
];

const CAPACITY_OPTIONS = [8, 10, 12, 14];

const TIME_SLOTS = [
  "07:00","07:30","08:00","08:30","09:00","09:30","10:00","10:30",
  "11:00","11:30","12:00","12:30","13:00","13:30","14:00","14:30",
  "15:00","15:30","16:00","16:30","17:00","17:30","18:00","18:30",
  "19:00","19:30","20:00","20:30","21:00","21:30","22:00","22:30",
];

const DURATION_OPTIONS = [60, 90, 120, 150, 180];

function getCurrentSlotIndex(): number | null {
  const now = new Date();
  const hour = now.getHours();
  const minute = now.getMinutes();
  const roundedMinute = minute < 30 ? "00" : "30";
  const timeStr = `${hour.toString().padStart(2, "0")}:${roundedMinute}`;
  const idx = TIME_SLOTS.indexOf(timeStr);
  return idx === -1 ? null : idx;
}

/** 예약된 방(avoidRoomId)을 제외, 현재 다른 스터디 예약이 없는 방에서 빈 좌석 추천 */
function findAlternativeSeat(
  rooms: Room[],
  avoidRoomId: string
): { roomName: string; seatNumber: number } | null {
  for (const room of rooms) {
    if (room.id === avoidRoomId) continue;
    if (room.reservedSlots.length > 0) continue;

    const layout = ROOM_SEAT_LAYOUTS[room.id];
    if (!layout) continue;

    const allSeats = layout.flat().filter((v): v is number => v !== null);
    for (const seat of allSeats) {
      if (!room.occupiedSeats.includes(seat)) {
        return { roomName: room.name, seatNumber: seat };
      }
    }
  }
  return null;
}

function App() {
  const [rooms, setRooms] = useState<Room[]>(INITIAL_ROOMS);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const [selectedCapacity, setSelectedCapacity] = useState<number>(8);

  const [mySeatRoomId, setMySeatRoomId] = useState<string | null>(null);
  const [mySeatNumber, setMySeatNumber] = useState<number | null>(null);

  const [myReservations, setMyReservations] = useState<MyReservation[]>([]);

  const [reservationModalRoomId, setReservationModalRoomId] =
    useState<string | null>(null);
  const [modalGroupSize, setModalGroupSize] = useState<number>(4);
  const [modalStartTime, setModalStartTime] = useState<string>("09:00");
  const [modalDuration, setModalDuration] = useState<number>(60);

  const [seatModalRoomId, setSeatModalRoomId] = useState<string | null>(null);
  const [selectedSeatNumber, setSelectedSeatNumber] = useState<number | null>(
    null
  );
  const [seatAgreementChecked, setSeatAgreementChecked] =
    useState<boolean>(false);

  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  const addNotification = (message: string) => {
    setNotifications((prev) => [
      { id: Date.now() + Math.random(), message },
      ...prev,
    ]);
    setUnreadCount((prev) => prev + 1);
  };

  const getModeLabel = (mode: RoomMode) => {
    switch (mode) {
      case "empty":
        return "공실";
      case "personal":
        return "개인 좌석 사용 중";
      case "study":
        return "스터디 그룹 사용 중";
      default:
        return "";
    }
  };

  /* ---------- 개인 좌석 입퇴실 (좌석 선택) ---------- */

  const openSeatModal = (roomId: string) => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return;

    const layout = ROOM_SEAT_LAYOUTS[roomId];
    const totalSeatsInLayout =
      layout?.flat().filter((v) => v !== null).length ?? room.capacity;

    if (room.occupiedSeats.length >= totalSeatsInLayout) {
      window.alert("해당 스터디룸의 좌석이 모두 찼습니다.");
      return;
    }

    setSeatModalRoomId(roomId);
    setSelectedSeatNumber(null);
    setSeatAgreementChecked(false);
  };

  const closeSeatModal = () => {
    setSeatModalRoomId(null);
    setSelectedSeatNumber(null);
    setSeatAgreementChecked(false);
  };

  const handlePersonalEnterClick = (roomId: string) => {
    if (mySeatRoomId !== null) {
      const currentRoom = rooms.find((r) => r.id === mySeatRoomId);
      const roomName = currentRoom ? currentRoom.name : `${mySeatRoomId}호`;
      window.alert(
        `이미 ${roomName}를 이용 중입니다. 먼저 퇴실해야 다른 방으로 이동할 수 있습니다.`
      );
      return;
    }
    openSeatModal(roomId);
  };

  const confirmSeatSelection = () => {
    if (!seatModalRoomId) return;

    const room = rooms.find((r) => r.id === seatModalRoomId);
    if (!room) return;

    if (selectedSeatNumber === null) {
      window.alert("이용할 좌석을 선택해 주세요.");
      return;
    }

    if (!seatAgreementChecked) {
      window.alert("안내 내용을 읽고 동의해 주셔야 입실할 수 있습니다.");
      return;
    }

    if (room.occupiedSeats.includes(selectedSeatNumber)) {
      window.alert("이미 다른 이용자가 사용 중인 좌석입니다.");
      return;
    }

    setRooms((prev: Room[]): Room[] =>
      prev.map((r): Room => {
        if (r.id !== seatModalRoomId) return r;

        const newOccupied = [...r.occupiedSeats, selectedSeatNumber].sort(
          (a, b) => a - b
        );
        const newOcc = newOccupied.length;
        const newMode: RoomMode = r.mode === "empty" ? "personal" : r.mode;

        const updatedRoom: Room = {
          ...r,
          occupiedSeats: newOccupied,
          currentOccupancy: newOcc,
          mode: newMode,
        };
        return updatedRoom;
      })
    );

    setMySeatRoomId(seatModalRoomId);
    setMySeatNumber(selectedSeatNumber);

    const roomName = room.name;
    addNotification(
      `현재 이용 좌석: ${roomName} ${selectedSeatNumber}번 좌석으로 입실했습니다.\n\n` +
        "※ 당일 스터디룸 예약이 있거나 이후 예약이 발생할 경우,\n" +
        "   해당 예약 시작 10분 전까지 자리를 비워야 합니다."
    );

    closeSeatModal();
  };

  const handlePersonalLeave = (roomId: string) => {
    if (mySeatRoomId !== roomId || mySeatNumber === null) {
      window.alert(
        "내가 사용 중인 방이 아닙니다. 다른 사람 좌석은 퇴실시킬 수 없습니다."
      );
      return;
    }

    setRooms((prev: Room[]): Room[] =>
      prev.map((room): Room => {
        if (room.id !== roomId) return room;

        const newOccupied = room.occupiedSeats.filter(
          (seat) => seat !== mySeatNumber
        );
        const newOcc = newOccupied.length;
        const newMode: RoomMode =
          newOcc === 0 && room.mode === "personal"
            ? "empty"
            : room.mode;

        const updatedRoom: Room = {
          ...room,
          occupiedSeats: newOccupied,
          currentOccupancy: newOcc,
          mode: newMode,
        };
        return updatedRoom;
      })
    );

    const roomName = rooms.find((r) => r.id === roomId)?.name ?? `${roomId}호`;
    addNotification(
      `내가 이용하던 ${roomName} ${mySeatNumber}번 좌석에서 퇴실했습니다.`
    );
    setMySeatRoomId(null);
    setMySeatNumber(null);
  };

  /* ---------- 스터디룸 예약 ---------- */

  const getSlotsForReservation = (startTime: string, duration: number) => {
    const startIndex = TIME_SLOTS.indexOf(startTime);
    if (startIndex === -1) return [];
    const slotCount = Math.ceil(duration / 30);
    const endIndex = startIndex + slotCount;
    return TIME_SLOTS.slice(startIndex, endIndex);
  };

  const openReservationModal = (roomId: string) => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return;

    const firstFreeSlot =
      TIME_SLOTS.find((t) => !room.reservedSlots.includes(t)) ?? TIME_SLOTS[0];

    setReservationModalRoomId(roomId);
    setModalGroupSize(Math.min(4, room.capacity));
    setModalStartTime(firstFreeSlot);
    setModalDuration(60);
  };

  const closeReservationModal = () => {
    setReservationModalRoomId(null);
  };

  const confirmReservation = () => {
    if (!reservationModalRoomId) return;

    const room = rooms.find((r) => r.id === reservationModalRoomId);
    if (!room) return;

    if (modalGroupSize <= 0) {
      window.alert("스터디 인원 수를 1명 이상으로 설정해 주세요.");
      return;
    }
    if (modalGroupSize > room.capacity) {
      window.alert(
        `${room.capacity}인실입니다. 스터디 인원 수를 ${room.capacity}명 이하로 설정해 주세요.`
      );
      return;
    }

    if (modalDuration <= 0 || modalDuration > 180) {
      window.alert("단체 이용은 최대 3시간(180분)까지 가능합니다.");
      return;
    }

    const newSlots = getSlotsForReservation(modalStartTime, modalDuration);
    if (newSlots.length === 0) {
      window.alert("선택한 시작 시각이 올바르지 않습니다.");
      return;
    }

    const hasConflict = newSlots.some((slot) =>
      room.reservedSlots.includes(slot)
    );
    if (hasConflict) {
      window.alert("이미 예약된 시간과 겹칩니다. 다른 시간대를 선택하세요.");
      return;
    }

    const summary = `${modalStartTime} 시작, ${modalDuration}분 이용 (그룹 ${modalGroupSize}명)`;

    setRooms((prev: Room[]): Room[] => {
      const updated: Room[] = prev.map((r): Room => {
        if (r.id !== reservationModalRoomId) return r;

        const mergedSlots = Array.from(
          new Set([...r.reservedSlots, ...newSlots])
        );

        const updatedRoom: Room = {
          ...r,
          reservedSlots: mergedSlots,
          nextStudyReservation: summary,
        };
        return updatedRoom;
      });
      return updated;
    });

    setMyReservations((prev) => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        roomId: room.id,
        slots: newSlots,
        summary,
      },
    ]);

    const anyPersonalUser = rooms.some((r) => r.mode === "personal");

    let alternativeMsg = "";
    if (anyPersonalUser) {
      const alt = findAlternativeSeat(rooms, room.id);
      if (alt) {
        alternativeMsg =
          `\n\n※ 현재 개인 좌석 이용자에게 안내:\n` +
          `   해당 스터디룸 예약 시간 10분 전까지 현재 좌석을 비우고,\n` +
          `   가능하다면 ${alt.roomName} ${alt.seatNumber}번 좌석으로 이동하는 것을 추천합니다.`;
      } else {
        alternativeMsg =
          `\n\n※ 현재 개인 좌석 이용자에게 안내:\n` +
          `   해당 스터디룸 예약 시간 10분 전까지 현재 좌석을 비우고,\n` +
          `   스터디룸 예약이 없는 다른 호실 중 비어 있는 좌석을 찾아 이동해 주세요.`;
      }
    }

    addNotification(
      `${room.name}에 스터디 예약을 완료했습니다.\n` +
        `- 인원: ${modalGroupSize}명\n` +
        `- 이용 시간: ${modalDuration}분 (단체 최대 3시간)\n` +
        `- 시작 시각: ${modalStartTime}\n\n` +
        `해당 시간대에는 추가 예약이 불가능하며, 시간표에서 회색으로 표시됩니다.${alternativeMsg}`
    );

    closeReservationModal();
  };

  const handleCancelMyReservations = (roomId: string) => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return;

    const mySlots = myReservations
      .filter((res) => res.roomId === roomId)
      .flatMap((res) => res.slots);

    if (mySlots.length === 0) {
      window.alert("이 방에는 내가 예약한 시간이 없습니다.");
      return;
    }

    const uniqueMySlots = Array.from(new Set(mySlots));

    setRooms((prev: Room[]): Room[] =>
      prev.map((r): Room => {
        if (r.id !== roomId) return r;
        const updatedSlots = r.reservedSlots.filter(
          (slot) => !uniqueMySlots.includes(slot)
        );
        const updatedRoom: Room = {
          ...r,
          reservedSlots: updatedSlots,
          nextStudyReservation: undefined,
        };
        return updatedRoom;
      })
    );

    setMyReservations((prev) =>
      prev.filter((res) => res.roomId !== roomId)
    );

    addNotification(
      `${room.name}에 대해 내가 예약한 시간들이 모두 취소되었습니다.`
    );
  };

  /* ---------- 공통 ---------- */

  const filteredRooms = rooms.filter(
    (room) => room.capacity === selectedCapacity
  );

  const currentRoomInModal = reservationModalRoomId
    ? rooms.find((r) => r.id === reservationModalRoomId)
    : null;

  const currentSeatRoom = seatModalRoomId
    ? rooms.find((r) => r.id === seatModalRoomId)
    : null;

  const currentSeatLayout: SeatLayout | null =
    currentSeatRoom && ROOM_SEAT_LAYOUTS[currentSeatRoom.id]
      ? ROOM_SEAT_LAYOUTS[currentSeatRoom.id]
      : null;

  const anyPersonalUserNow = rooms.some((r) => r.mode === "personal");
  const currentSlotIndex = getCurrentSlotIndex();
  const earliestAllowedIndex: number | null =
    anyPersonalUserNow && currentSlotIndex !== null
      ? currentSlotIndex + 2
      : null;

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>도서관 스터디룸·개인좌석 통합 관리 시스템</h1>
          <p className="subtitle">
            스터디룸과 개인좌석의 이용 현황을 확인하고 예약할 수 있는 화면입니다.
          </p>
        </div>

        <button
          className="bell-button"
          onClick={() => {
            setIsNotificationOpen(true);
            setUnreadCount(0);
          }}
          aria-label="알림 열기"
        >
          <span className="bell-icon">🔔</span>
          {unreadCount > 0 && (
            <span className="bell-badge">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </header>

      <main className="layout">
        <section className="card-panel">
          <div className="capacity-tabs">
            {CAPACITY_OPTIONS.map((cap) => (
              <button
                key={cap}
                className={
                  cap === selectedCapacity
                    ? "capacity-tab capacity-tab-active"
                    : "capacity-tab"
                }
                onClick={() => setSelectedCapacity(cap)}
              >
                {cap}인실
              </button>
            ))}
          </div>

          <div className="room-grid">
            {filteredRooms.map((room) => {
              const hasMyReservation = myReservations.some(
                (res) => res.roomId === room.id
              );
              const isMySeatRoom = mySeatRoomId === room.id;

              return (
                <article key={room.id} className="room-card">
                  <header className="room-card-header">
                    <div className="room-name-area">
                      <h3 className="room-name">{room.name}</h3>
                      <span className="room-capacity-pill">
                        정원 {room.capacity}명
                      </span>
                    </div>
                    <span
                      className={`room-mode-badge mode-${room.mode}`}
                    >
                      {getModeLabel(room.mode)}
                    </span>
                  </header>

                  <div className="room-card-body">
                    <p className="room-occupancy">
                      현재 인원{" "}
                      <strong>
                        {room.currentOccupancy}/{room.capacity}명
                      </strong>
                    </p>
                    <p className="room-next-reservation">
                      {room.nextStudyReservation
                        ? room.nextStudyReservation
                        : "다음 스터디룸 예약 없음"}
                    </p>
                  </div>

                  <footer className="room-card-footer">
                    <div className="room-card-buttons">
                      <button
                        className="btn btn-outline"
                        onClick={() =>
                          handlePersonalEnterClick(room.id)
                        }
                        disabled={
                          mySeatRoomId !== null ||
                          room.occupiedSeats.length >= room.capacity
                        }
                      >
                        개인 입실
                      </button>
                      <button
                        className="btn btn-ghost"
                        onClick={() => handlePersonalLeave(room.id)}
                        disabled={!isMySeatRoom || mySeatNumber === null}
                      >
                        개인 퇴실
                      </button>
                    </div>
                    <div className="room-card-buttons">
                      <button
                        className="btn btn-primary"
                        onClick={() => openReservationModal(room.id)}
                      >
                        스터디 예약
                      </button>
                      <button
                        className="btn btn-ghost"
                        onClick={() => handleCancelMyReservations(room.id)}
                        disabled={!hasMyReservation}
                      >
                        내 예약 취소
                      </button>
                    </div>
                  </footer>
                </article>
              );
            })}
          </div>

          <p className="hint">
            ※ 한 번에 한 방의 좌석만 이용할 수 있고, 내가 예약한 스터디룸
            시간만 취소할 수 있습니다.
          </p>
        </section>
      </main>

      {/* 좌석 선택 모달 */}
      {seatModalRoomId && currentSeatRoom && currentSeatLayout && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3 className="modal-title">
              {currentSeatRoom.name} 좌석 선택
            </h3>
            <p className="modal-subtitle">
              출입문에서 먼 쪽부터 1번 좌석입니다.
            </p>

            <div className="modal-section">
              <h4>1. 좌석 선택</h4>
              <p className="modal-help">
                회색 좌석은 이미 사용 중인 좌석입니다. 다른 좌석을 선택해
                주세요.
              </p>
              <div className="seat-layout">
                {currentSeatLayout.map((row, rowIdx) => (
                  <div className="seat-layout-row" key={rowIdx}>
                    {row.map((cell, colIdx) => {
                      if (cell === null) {
                        return (
                          <div
                            key={colIdx}
                            className="seat-empty"
                            aria-hidden="true"
                          />
                        );
                      }
                      const num = cell;
                      const isOccupied =
                        currentSeatRoom.occupiedSeats.includes(num);
                      const isSelected = selectedSeatNumber === num;

                      let className = "seat";
                      if (isOccupied) className += " seat-occupied";
                      else if (isSelected) className += " seat-selected";

                      return (
                        <button
                          key={colIdx}
                          className={className}
                          onClick={() =>
                            !isOccupied && setSelectedSeatNumber(num)
                          }
                          disabled={isOccupied}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="modal-section">
              <h4>2. 이용 안내 동의</h4>
              <div className="seat-agreement-box">
                <p>
                  · 해당 스터디룸에 예약이 있거나 이후 예약이 들어올 경우,
                  <strong> 예약 시작 10분 전까지</strong> 현재 좌석에서 퇴실해야
                  합니다.
                </p>
                <p>
                  · 퇴실 안내를 받으면 즉시 다른 좌석으로 이동하거나 이용을
                  종료해야 합니다.
                </p>
              </div>
              <label className="seat-agreement-check">
                <input
                  type="checkbox"
                  checked={seatAgreementChecked}
                  onChange={(e) =>
                    setSeatAgreementChecked(e.target.checked)
                  }
                />
                <span>위 내용을 모두 읽고 동의합니다.</span>
              </label>
            </div>

            <div className="modal-actions">
              <button
                className="modal-btn secondary"
                onClick={closeSeatModal}
              >
                취소
              </button>
              <button
                className="modal-btn primary"
                onClick={confirmSeatSelection}
                disabled={!seatAgreementChecked}
              >
                좌석 선택 및 입실
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 스터디 예약 모달 */}
      {reservationModalRoomId && currentRoomInModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3 className="modal-title">
              {currentRoomInModal.name} 스터디 예약
            </h3>
            <p className="modal-subtitle">
              단체 이용은 최대 3시간까지 가능합니다. 이미 예약된 시간대는 회색으로
              표시됩니다.
            </p>

            <div className="modal-section">
              <h4>1. 스터디 인원 수</h4>
              <div className="modal-row">
                <button
                  className="round-icon-button"
                  onClick={() =>
                    setModalGroupSize((prev) => Math.max(1, prev - 1))
                  }
                >
                  −
                </button>
                <span className="modal-number">
                  {modalGroupSize}명 / 최대 {currentRoomInModal.capacity}명
                </span>
                <button
                  className="round-icon-button"
                  onClick={() =>
                    setModalGroupSize((prev) =>
                      Math.min(currentRoomInModal.capacity, prev + 1)
                    )
                  }
                >
                  ＋
                </button>
              </div>
            </div>

            <div className="modal-section">
              <h4>2. 이용 시간 (최대 3시간)</h4>
              <div className="chip-row">
                {DURATION_OPTIONS.map((d) => (
                  <button
                    key={d}
                    className={
                      d === modalDuration ? "chip chip-active" : "chip"
                    }
                    onClick={() => setModalDuration(d)}
                  >
                    {d}분
                  </button>
                ))}
              </div>
            </div>

            <div className="modal-section">
              <h4>3. 시작 시각 선택</h4>
              <p className="modal-help">
                이미 예약된 시간대는 회색으로 표시되어 선택할 수 없습니다.
                <br />
                개인 좌석 이용자가 있을 경우,{" "}
                <strong>현재 시간으로부터 1시간 이내 시간</strong>도 회색으로
                표시되어 선택할 수 없습니다.
              </p>
              <div className="time-slot-grid">
                {TIME_SLOTS.map((t, idx) => {
                  const isReserved =
                    currentRoomInModal.reservedSlots.includes(t);
                  const isTooEarly =
                    earliestAllowedIndex !== null &&
                    idx < earliestAllowedIndex;
                  const disabled = isReserved || isTooEarly;

                  const isActive = t === modalStartTime && !disabled;

                  let className = "time-slot";
                  if (disabled) className += " time-slot-disabled";
                  else if (isActive) className += " time-slot-active";

                  return (
                    <button
                      key={t}
                      className={className}
                      onClick={() => !disabled && setModalStartTime(t)}
                      disabled={disabled}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="modal-actions">
              <button
                className="modal-btn secondary"
                onClick={closeReservationModal}
              >
                취소
              </button>
              <button
                className="modal-btn primary"
                onClick={confirmReservation}
              >
                예약 확정
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 알림 사이드바 */}
      {isNotificationOpen && (
        <div
          className="notif-backdrop"
          onClick={() => setIsNotificationOpen(false)}
        >
          <aside
            className="notif-sidebar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="notif-header">
              <h2>알림·이동 안내 로그</h2>
              <button
                className="notif-close"
                onClick={() => setIsNotificationOpen(false)}
                aria-label="알림 닫기"
              >
                ✕
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="empty-log">
                아직 알림이 없습니다.
              </p>
            ) : (
              <ul className="notification-list">
                {notifications.map((n) => (
                  <li key={n.id} className="notification-item">
                    {n.message.split("\n").map((line, idx) => (
                      <p key={idx}>{line}</p>
                    ))}
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

export default App;
