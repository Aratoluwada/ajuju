"use client";

import { useEffect, useRef } from "react";
import { play } from "@/lib/sound";

type Props = {
  board: (string | null)[];
  line?: number[] | null;
  last?: number | null;
  locked: boolean;
  onPlay: (cell: number) => void;
};

export function Mark({ mark }: { mark: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {mark === "X"
        ? <path d="M26 26l48 48M74 26L26 74" stroke="#ff5ca8" strokeWidth="20" strokeLinecap="round" />
        : <circle cx="50" cy="50" r="27" fill="none" stroke="#2b5bff" strokeWidth="19" />}
    </svg>
  );
}

export default function TicBoard({ board, line, last, locked, onPlay }: Props) {
  const crosses = board.filter((mark) => mark === "X").length;
  const noughts = board.filter((mark) => mark === "O").length;
  const before = useRef({ crosses, noughts });
  useEffect(() => {
    if (crosses > before.current.crosses) play("cross");
    if (noughts > before.current.noughts) play("nought");
    before.current = { crosses, noughts };
  }, [crosses, noughts]);

  return (
    <div className="tic-board">
      {board.map((mark, index) => (
        <button
          key={index}
          type="button"
          className={`${line?.includes(index) ? "in-line" : ""} ${last === index ? "is-last" : ""}`}
          disabled={locked || mark !== null}
          aria-label={`Row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}: ${mark ?? "empty"}`}
          onClick={() => onPlay(index)}
        >{mark && <Mark mark={mark} />}</button>
      ))}
    </div>
  );
}
