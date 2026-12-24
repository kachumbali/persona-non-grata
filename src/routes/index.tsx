import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CharacterBuilder } from "@/game/components/CharacterBuilder";
import { TitleScreen } from "@/game/components/TitleScreen";
import { IntroScreen } from "@/game/components/IntroScreen";
import { GameScreen } from "@/game/components/GameScreen";
import { DispatchGame } from "@/game/components/dispatch/DispatchGame";
import { ErrorBoundary } from "@/game/components/ErrorBoundary";
import { activeChapter } from "@/game/chapters";
import { initSaves } from "@/game/saves";
import { useGame } from "@/game/store";
import { player } from "@/game/music";

// Load the save slots before the first render (the game reads browser storage, so client only).
if (typeof window !== "undefined") {
  initSaves();
  player.install(); // music starts after the first click or key press (browser autoplay rules)
}

export const Route = createFileRoute("/")({
  ssr: false, // the game reads its save from the browser
  head: () => {
    const chapter = activeChapter().manifest;
    const description = `${chapter.label}: ${chapter.title}. Manage limited time, embassy funds and diplomatic relationships as acting head of mission.`;
    return {
      meta: [
        { title: `Persona Non Grata — ${chapter.label}` },
        { name: "description", content: description },
        { property: "og:title", content: `Persona Non Grata — ${chapter.label}` },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: Index,
});

type ScreenName = "intro" | "title" | "play" | "days";

function Index() {
  const [screen, setScreen] = useState<ScreenName>("intro");
  const toTitle = () => setScreen("title");
  // The intro, menu and character builder play the title track; the games pick the music in play.
  const inCareer = useGame((s) => s.character !== null) && screen === "play";
  const playing = inCareer || screen === "days";
  useEffect(() => {
    if (!playing) player.want("title");
  }, [playing]);
  // A render error on either screen shows the apology; "Back to the title screen" leaves the save as it was.
  return (
    <ErrorBoundary onBackToTitle={toTitle}>
      <Screen
        screen={screen}
        onIntroDone={toTitle}
        onPlay={() => setScreen("play")}
        onDays={() => setScreen("days")}
        onTitle={toTitle}
      />
    </ErrorBoundary>
  );
}

function Screen({
  screen,
  onIntroDone,
  onPlay,
  onDays,
  onTitle,
}: {
  screen: ScreenName;
  onIntroDone: () => void;
  onPlay: () => void;
  onDays: () => void;
  onTitle: () => void;
}) {
  const hasCharacter = useGame((s) => s.character !== null);
  if (screen === "intro") return <IntroScreen onComplete={onIntroDone} />;
  if (screen === "title") return <TitleScreen onNew={onPlay} onLoad={onPlay} onDays={onDays} />;
  if (screen === "days") return <DispatchGame onMenu={onTitle} />;
  return hasCharacter ? <GameScreen onMenu={onTitle} /> : <CharacterBuilder />;
}
