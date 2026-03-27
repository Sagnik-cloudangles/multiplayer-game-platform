import React from "react";

function setMetaDescription(content: string) {
  const name = "description";
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("name", name);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

export function AboutPage() {
  React.useEffect(() => {
    document.title = "About · Game Platform";
    setMetaDescription(
      "Learn about Game Platform: our mission, values, multiplayer features, and how to contact us."
    );
  }, []);

  return (
    <main className="col" aria-labelledby="about-title" style={{ gap: 16 }}>
      <header className="card glow">
        <div className="pill good">About</div>
        <h1 id="about-title" className="heroTitle" style={{ marginTop: 10 }}>
          Game Platform
        </h1>
        <p className="heroSub">
          Multiplayer game platform for playing in lobbies with friends.
        </p>
      </header>

      <div className="grid">
        <section className="card hover span6" aria-labelledby="about-mission">
          <h2 id="about-mission" className="sectionTitle">
            Mission & values
          </h2>
          <div className="muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
            <ul>
              <li>
                <strong>Fair play</strong> — server-authoritative gameplay and clear rules.
              </li>
              <li>
                <strong>Low-latency</strong> — real-time interactions that feel responsive.
              </li>
              <li>
                <strong>Accessibility</strong> — a usable UI with sensible defaults and keyboard support.
              </li>
            </ul>
          </div>
        </section>

        <section className="card hover span6" aria-labelledby="about-offers">
          <h2 id="about-offers" className="sectionTitle">
            What we offer
          </h2>
          <div className="muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
            <ul>
              <li>Lobbies (invite codes, small groups)</li>
              <li>In-lobby chat</li>
              <li>Spectator mode</li>
              <li>A foundation for persistence + rankings</li>
            </ul>
          </div>
        </section>

        <section className="card hover span12" aria-labelledby="about-how">
          <h2 id="about-how" className="sectionTitle">
            How it works
          </h2>
          <p className="muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
            Create or join a lobby, pick a game, ready up, and start playing. Spectators can watch and chat while the server enforces
            permissions.
          </p>
        </section>

        <section className="card hover span12" aria-labelledby="about-contact">
          <h2 id="about-contact" className="sectionTitle">
            Contact
          </h2>
          <p className="muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
            Email us at{" "}
            <a href="mailto:support@example.com" aria-label="Email Game Platform support at support@example.com">
              support@example.com
            </a>
            {" "}for help, feedback, or feature requests.
          </p>
        </section>
      </div>
    </main>
  );
}

