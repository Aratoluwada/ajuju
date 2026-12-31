import { useGameMusic, useSoundWhen } from "@/lib/sound";
import GameTop from "./game-top";

export const TIMED_OUT = -1;

type Props = {
  tone: string;
  href: string;
  total: number;
  index: number;
  timer?: React.ReactNode;
  image?: string | null;
  imageAlt?: string;
  prompt: string;
  options: string[];
  /** The option picked, TIMED_OUT, or null while there's still time. */
  picked: number | null;
  /** Null until the answer can be shown. */
  answer: number | null;
  fact?: string;
  busy?: boolean;
  error?: string;
  onPick: (option: number) => void;
  onNext: () => void;
};

/** One question at a time, for anyone playing alone. */
export default function QuizBoard({ tone, href, total, index, timer, image, imageAlt = "", prompt, options, picked, answer, fact, busy, error, onPick, onNext }: Props) {
  const shown = answer !== null;
  useGameMusic();
  useSoundWhen(shown && (picked === answer ? "right" : picked === null || picked === TIMED_OUT ? "timeup" : "wrong"), index);
  return (
    <main className={`screen pale ${tone}`}>
      <GameTop href={href} steps={{ total, current: index }}>{timer}</GameTop>
      {image
        // eslint-disable-next-line @next/next/no-img-element -- small local SVG
        ? <div className="flag-stage"><img key={image} className="flag" src={image} alt={imageAlt} width={264} height={198} /></div>
        : <div className="grow" />}
      <h1 className={`question ${prompt.length > 90 ? "long" : ""}`}>{prompt}</h1>
      <div className="answers">
        {options.map((option, i) => {
          const look = !shown ? (picked === null ? "" : picked === i ? "picked" : "faded") : i === answer ? "right" : picked === i ? "wrong" : "faded";
          return (
            <button key={option} type="button" className={`answer ${look}`} disabled={shown || picked !== null} onClick={() => onPick(i)}>
              <span>{option}</span>
              {look === "right" ? <small>Correct</small> : look === "wrong" ? <small>Your pick</small> : null}
            </button>
          );
        })}
      </div>
      <div className="after-answer" role="status">
        {shown && <p><strong>{picked === answer ? "Yes!" : picked === null || picked === TIMED_OUT ? "Time's up." : "Not this time."}</strong> {fact}</p>}
        {error && <p className="error">{error}</p>}
      </div>
      <button type="button" className="btn" disabled={!shown || busy} onClick={onNext}>{index + 1 === total ? "See my score" : "Next"}</button>
    </main>
  );
}
