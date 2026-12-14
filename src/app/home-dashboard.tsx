"use client";

import { useState } from "react";

const games = [
  { name: "Memory Match", category: "Memory", players: "2–8 players", icon: "▦", tone: "lavender", description: "Flip, remember, and race your friends to find every pair." },
  { name: "Tic Tac Toe", category: "Strategy", players: "2 players", icon: "×", tone: "peach", description: "A familiar classic. Read the board and make your move." },
  { name: "Rock Paper Scissors", category: "Quick play", players: "2–8 players", icon: "✊", tone: "mint", description: "Make your pick at the same time. Best of the bunch wins." },
  { name: "Flag Rush", category: "Geography", players: "2–8 players", icon: "⚑", tone: "blue", description: "Spot the flag before anyone else does." },
  { name: "Capital Clash", category: "Geography", players: "2–8 players", icon: "⌖", tone: "yellow", description: "Match countries with their capitals under pressure." },
  { name: "Topic Trivia", category: "Trivia", players: "2–8 players", icon: "?", tone: "pink", description: "Pick a topic, test what you know, and take the bragging rights." },
];

type Panel = "create" | "join" | null;

export default function HomeDashboard() {
  const [panel, setPanel] = useState<Panel>(null);
  const [selectedGame, setSelectedGame] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState("");
  const [notice, setNotice] = useState("");

  const closePanel = () => {
    setPanel(null);
    setNotice("");
  };

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Ajuju home">
          <span className="brand-mark">a.</span>
          <span>ajuju</span>
        </a>
        <div className="sidebar-label">MENU</div>
        <nav className="side-nav" aria-label="Main navigation">
          <a className="nav-link active" href="#home"><span>⌂</span> Home</a>
          <a className="nav-link" href="#games"><span>▦</span> Explore games</a>
          <a className="nav-link" href="#friends"><span>♧</span> Friends <i>0</i></a>
          <a className="nav-link" href="#leaderboard"><span>♜</span> Leaderboard</a>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <span className="tip-spark">✳</span>
            <strong>Good games. Great company.</strong>
            <p>The best part is who you play with.</p>
          </div>
          <button className="profile-button" type="button" onClick={() => setNotice("Your profile will be available when accounts are connected.")}>
            <span className="avatar avatar-self">Y</span>
            <span className="profile-copy"><strong>Your profile</strong><small>Guest account</small></span>
            <span className="profile-more">···</span>
          </button>
        </div>
      </aside>

      <section className="main-area" id="home">
        <header className="topbar">
          <div className="breadcrumb">PLAYGROUND <span>/</span> HOME</div>
          <div className="top-actions">
            <span className="online-indicator"><i /> Multiplayer preview</span>
            <button className="icon-button" type="button" aria-label="Notifications" onClick={() => setNotice("You’re all caught up.")}>♧</button>
            <span className="avatar avatar-self top-avatar">Y</span>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <p className="eyebrow">YOUR FRIENDS ARE YOUR OPPONENTS</p>
              <h1>Play a little.<br /><span>Laugh a lot.</span></h1>
              <p className="welcome-description">A little friendly competition goes a long way. Pick a game, invite your people, and let the fun begin.</p>
              <div className="welcome-actions">
                <button className="button button-primary" onClick={() => setPanel("create")} type="button"><span>＋</span> Create a room</button>
                <button className="button button-secondary" onClick={() => setPanel("join")} type="button">Join with a code <span>↗</span></button>
              </div>
            </div>
            <div className="hero-art" aria-label="Illustration of friends playing together">
              <div className="art-orbit orbit-one" />
              <div className="art-orbit orbit-two" />
              <div className="art-star star-one">✳</div><div className="art-star star-two">✦</div>
              <div className="art-card art-card-back"><span>?</span><small>YOUR MOVE</small></div>
              <div className="art-card art-card-front"><span>✕</span><small>LET’S PLAY</small></div>
              <div className="art-dice">⚄</div>
              <div className="art-caption">GOOD TIMES<br />LOADING...</div>
            </div>
          </section>

          <section className="quick-stats" aria-label="Your activity">
            <div className="stat-item"><span className="stat-icon stat-purple">♧</span><div><strong>0</strong><small>Friends online</small></div></div>
            <div className="stat-item"><span className="stat-icon stat-orange">♜</span><div><strong>0</strong><small>Games played</small></div></div>
            <div className="stat-item"><span className="stat-icon stat-green">✧</span><div><strong>0</strong><small>Total points</small></div></div>
            <div className="stat-note"><span>✦</span> Your next win is waiting.</div>
          </section>

          <section className="games-section" id="games">
            <div className="section-heading">
              <div><p className="eyebrow">FIND YOUR NEXT FAVOURITE</p><h2>Pick your game</h2></div>
              <a href="#games" className="text-link" onClick={(event) => { event.preventDefault(); setNotice("All six launch games are shown here."); }}>All games <span>↗</span></a>
            </div>
            <div className="game-grid">
              {games.map((game, index) => (
                <button className="game-card" type="button" key={game.name} onClick={() => setSelectedGame(game.name)}>
                  <div className={`game-art ${game.tone}`}>
                    <span className="game-number">0{index + 1}</span>
                    <span className="game-symbol">{game.icon}</span>
                    <span className="game-art-label">{game.category.toUpperCase()}</span>
                  </div>
                  <div className="game-info"><div><h3>{game.name}</h3><p>{game.players}</p></div><span className="game-arrow">↗</span></div>
                </button>
              ))}
            </div>
          </section>

          <section className="bottom-panels">
            <div className="empty-panel" id="friends">
              <div className="panel-icon">♧</div><div><h3>Your people, your party.</h3><p>Add friends and they’ll show up here. Your next game is better together.</p></div>
              <button type="button" className="small-outline" onClick={() => setNotice("Friend requests will be available when accounts are connected.")}>Find friends <span>↗</span></button>
            </div>
            <div className="leader-panel" id="leaderboard">
              <div className="leader-top"><div><p className="eyebrow">THE FRIENDLY RIVALRY</p><h3>Leaderboard</h3></div><span className="trophy">♜</span></div>
              <p>Your leaderboard will take shape as you play.</p>
              <span className="leader-foot">GLOBAL · FRIENDS · YOUR GAMES</span>
            </div>
          </section>
          <footer className="page-footer"><span>© 2026 Ajuju</span><span>Made for the love of playing together <b>✳</b></span></footer>
        </div>
      </section>

      {notice && <div className="toast" role="status"><span>✳</span>{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}

      {(panel || selectedGame) && (
        <div className="modal-backdrop" onClick={() => { closePanel(); setSelectedGame(null); }}>
          <section className="modal" role="dialog" aria-modal="true" aria-label={panel === "create" ? "Create a room" : panel === "join" ? "Join a room" : selectedGame ?? "Game details"} onClick={(event) => event.stopPropagation()}>
            <button className="modal-close" type="button" onClick={() => { closePanel(); setSelectedGame(null); }} aria-label="Close">×</button>
            {panel === "create" && <><p className="eyebrow">BRING YOUR PEOPLE TOGETHER</p><h2>Create a room</h2><p className="modal-description">Set up a private room and invite your friends with a simple code.</p><label className="field-label" htmlFor="room-size">Room size</label><select id="room-size" className="field"><option>2 players</option><option>4 players</option><option>6 players</option><option>8 players</option></select><button className="button button-primary modal-action" type="button" onClick={() => setNotice("Room creation will be enabled when the realtime backend is connected.")}>Create room <span>↗</span></button><p className="modal-footnote">Room creation is being connected to the multiplayer service.</p></>}
            {panel === "join" && <><p className="eyebrow">GOT AN INVITE?</p><h2>Join a room</h2><p className="modal-description">Enter the six-character room code your friend shared with you.</p><label className="field-label" htmlFor="room-code">Room code</label><input id="room-code" className="field code-field" value={roomCode} maxLength={6} onChange={(event) => setRoomCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="E.G. A7K2QX" /><button className="button button-primary modal-action" type="button" disabled={roomCode.length !== 6} onClick={() => setNotice("Joining rooms will be enabled when the realtime backend is connected.")}>Continue <span>↗</span></button><p className="modal-footnote">Room joining is being connected to the multiplayer service.</p></>}
            {selectedGame && (() => { const game = games.find((item) => item.name === selectedGame); return game ? <><div className={`modal-game-art ${game.tone}`}>{game.icon}</div><p className="eyebrow">{game.category.toUpperCase()} · PHASE 01</p><h2>{game.name}</h2><p className="modal-description">{game.description}</p><p className="player-pill">{game.players}</p><button className="button button-primary modal-action" type="button" onClick={() => { setSelectedGame(null); setPanel("create"); }}>Play with friends <span>↗</span></button></> : null; })()}
          </section>
        </div>
      )}
    </main>
  );
}
