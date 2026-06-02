import type { FormEvent, ReactNode } from "react";
import type { ShareFallbackState } from "./share";
import type { ClientRoom, RoomResult } from "./types";

type ScreenProps = {
  children: ReactNode;
  stateLabel: string;
};

export function RoomFrame({ children, stateLabel }: ScreenProps) {
  return (
    <main className="room-shell">
      <section className="phone-frame" aria-label="Room de vote">
        <header className="room-top">
          <BrandMark />
          <span className="room-state">{stateLabel}</span>
        </header>
        {children}
      </section>
    </main>
  );
}

export function BrandMark() {
  return (
    <div className="brand-lockup" aria-label="Aye-aye">
      <span className="brand-logo" aria-hidden="true" />
      <span className="brand">Aye-aye</span>
    </div>
  );
}

type LandingScreenProps = {
  onCreate: () => void;
  onJoin: () => void;
};

export function LandingScreen({ onCreate, onJoin }: LandingScreenProps) {
  return (
    <div className="screen">
      <div className="hero">
        <p className="eyebrow">invite-only</p>
        <h1>Qui dans le groupe ?</h1>
      </div>
      <p className="lead">Votez en prive. Revelez ensemble.</p>
      <div className="actions">
        <button className="button button-primary" type="button" onClick={onCreate}>
          Creer une room
        </button>
        <button className="button button-secondary" type="button" onClick={onJoin}>
          Rejoindre
        </button>
      </div>
    </div>
  );
}

type CreateRoomScreenProps = {
  onSubmit: (title: string, pseudo: string) => void;
  onBack: () => void;
};

export function CreateRoomScreen({ onSubmit, onBack }: CreateRoomScreenProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSubmit(String(form.get("title") ?? ""), String(form.get("pseudo") ?? ""));
  };

  return (
    <form className="screen" onSubmit={handleSubmit}>
      <div>
        <p className="eyebrow">creation</p>
        <h2>Nouvelle room</h2>
      </div>
      <div className="form">
        <label className="field">
          <span className="label">Nom</span>
          <input className="input" name="title" autoComplete="off" maxLength={40} defaultValue="Best of safe" />
        </label>
        <label className="field">
          <span className="label">Pseudo</span>
          <input className="input" name="pseudo" autoComplete="nickname" maxLength={32} required />
        </label>
      </div>
      <div className="actions">
        <button className="button button-primary" type="submit">
          Lancer
        </button>
        <button className="button button-ghost" type="button" onClick={onBack}>
          Retour
        </button>
      </div>
    </form>
  );
}

type JoinRoomScreenProps = {
  inviteToken: string;
  onSubmit: (inviteToken: string, pseudo: string) => void;
  onBack: () => void;
};

export function JoinRoomScreen({ inviteToken, onSubmit, onBack }: JoinRoomScreenProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSubmit(String(form.get("inviteToken") ?? ""), String(form.get("pseudo") ?? ""));
  };

  return (
    <form className="screen" onSubmit={handleSubmit}>
      <div>
        <p className="eyebrow">sans compte</p>
        <h2>Rejoindre</h2>
      </div>
      <div className="form">
        <label className="field">
          <span className="label">Lien ou token</span>
          <input className="input" name="inviteToken" autoComplete="off" defaultValue={inviteToken} required />
        </label>
        <label className="field">
          <span className="label">Pseudo</span>
          <input className="input" name="pseudo" autoComplete="nickname" maxLength={32} required />
        </label>
      </div>
      <div className="actions">
        <button className="button button-primary" type="submit">
          Entrer
        </button>
        <button className="button button-ghost" type="button" onClick={onBack}>
          Retour
        </button>
      </div>
    </form>
  );
}

type WaitingScreenProps = {
  room: ClientRoom;
  isRealtimeReady: boolean;
  inviteUrl: string;
  onInviteShare: () => void;
  onStartVote: () => void;
};

export function WaitingScreen({ room, isRealtimeReady, inviteUrl, onInviteShare, onStartVote }: WaitingScreenProps) {
  const missing = Math.max(0, room.minimumParticipants - room.members.length);

  return (
    <div className="screen">
      <div>
        <p className="eyebrow">en attente</p>
        <h2>{room.title}</h2>
      </div>
      <Progress current={room.members.length} total={room.minimumParticipants} label="Participants" />
      <ul className="people" aria-label="Participants">
        {room.members.map((member) => (
          <li className="pill" key={member.memberToken}>
            {member.pseudo}
          </li>
        ))}
      </ul>
      <p className="microcopy" aria-live="polite">
        {missing === 0 ? "Pret pour voter." : `${missing} personne${missing > 1 ? "s" : ""} encore.`}
      </p>
      <p className="microcopy">{isRealtimeReady ? "Synchro active." : "Synchro locale."}</p>
      <label className="field">
        <span className="label">Invitation</span>
        <input className="input" readOnly value={inviteUrl} aria-label="Lien invitation" />
      </label>
      <button className="button button-secondary" type="button" onClick={onInviteShare}>
        Copier
      </button>
      <div className="actions">
        <button className="button button-primary" type="button" disabled={missing > 0} onClick={onStartVote}>
          Voter
        </button>
      </div>
    </div>
  );
}

type VoteScreenProps = {
  room: ClientRoom;
  currentPromptIndex: number;
  selectedToken: string;
  onSelect: (memberToken: string) => void;
  onSubmit: () => void;
};

export function VoteScreen({ room, currentPromptIndex, selectedToken, onSelect, onSubmit }: VoteScreenProps) {
  const prompt = room.prompts[currentPromptIndex];
  const step = currentPromptIndex + 1;

  if (prompt === undefined) {
    return null;
  }

  return (
    <div className="screen">
      <Progress current={step} total={room.prompts.length} label="Questions" />
      <div>
        <p className="eyebrow">vote</p>
        <h2>{prompt.text}</h2>
      </div>
      <fieldset className="choice-list">
        <legend className="sr-only">Choisir un membre</legend>
        {room.members.map((member) => (
          <label className="choice" key={member.memberToken}>
            <span>{member.pseudo}</span>
            <input
              type="radio"
              name="candidate"
              value={member.memberToken}
              checked={selectedToken === member.memberToken}
              onChange={() => onSelect(member.memberToken)}
            />
          </label>
        ))}
      </fieldset>
      <div className="actions">
        <button className="button button-primary" type="button" disabled={selectedToken.length === 0} onClick={onSubmit}>
          {step === room.prompts.length ? "Terminer" : "Question suivante"}
        </button>
      </div>
    </div>
  );
}

type RevealScreenProps = {
  room: ClientRoom;
  results: RoomResult[];
  fallbackShare: ShareFallbackState | null;
  showInstallCoachmark: boolean;
  onDownload: () => void;
  onShare: () => void;
  onClone: () => void;
  onDismissInstallCoachmark: () => void;
};

export function RevealScreen({
  room,
  results,
  fallbackShare,
  showInstallCoachmark,
  onDownload,
  onShare,
  onClone,
  onDismissInstallCoachmark
}: RevealScreenProps) {
  const topResult = results.find((result) => result.winner !== null) ?? results[0];

  return (
    <div className="screen">
      <div>
        <p className="eyebrow">revelation</p>
        <h2>Resultats</h2>
      </div>
      {topResult !== undefined ? <ResultCard result={topResult} /> : null}
      <div aria-label="Top reponses">
        {results.map((result) => (
          <p className="microcopy" key={result.promptKey}>
            {result.winner?.pseudo ?? "Encore personne"} - {result.text}
          </p>
        ))}
      </div>
      <div className="actions">
        <button className="button button-primary" type="button" onClick={onShare}>
          Partager
        </button>
        <button className="button button-secondary" type="button" onClick={onDownload}>
          Telecharger
        </button>
        <button className="button button-ghost" type="button" onClick={onClone}>
          Cloner
        </button>
      </div>
      {fallbackShare !== null ? <ShareFallbackPanel fallback={fallbackShare} /> : null}
      {showInstallCoachmark ? <InstallCoachmark onDismiss={onDismissInstallCoachmark} /> : null}
      <p className="microcopy">Room {room.inviteToken.slice(0, 12)}</p>
    </div>
  );
}

type ResultCardProps = {
  result: RoomResult;
};

export function ResultCard({ result }: ResultCardProps) {
  return (
    <article className="result-card" aria-label="Carte de resultat">
      <p className="microcopy">{result.text}</p>
      <div className="winner">{result.winner?.pseudo ?? "A reveler"}</div>
      <p className="microcopy">{result.votes} vote{result.votes > 1 ? "s" : ""}</p>
    </article>
  );
}

type ShareFallbackPanelProps = {
  fallback: ShareFallbackState;
};

export function ShareFallbackPanel({ fallback }: ShareFallbackPanelProps) {
  return (
    <section className="share-fallback" aria-label="Options de partage">
      <p className="microcopy">{fallback.copied ? "Lien copie. Sinon:" : "Copiez le lien ou ouvrez:"}</p>
      <div className="share-links">
        {fallback.links.map((link) => (
          <a className="share-link" href={link.href} key={link.label} rel="noreferrer" target="_blank">
            {link.label}
          </a>
        ))}
      </div>
      <label className="field">
        <span className="label">Lien</span>
        <input className="input" readOnly value={fallback.copyText} />
      </label>
    </section>
  );
}

type InstallCoachmarkProps = {
  onDismiss: () => void;
};

export function InstallCoachmark({ onDismiss }: InstallCoachmarkProps) {
  return (
    <aside className="coachmark" aria-label="Installer l'app">
      <div>
        <p className="eyebrow">iPhone</p>
        <p className="microcopy">Partager puis Ajouter a l'ecran d'accueil.</p>
      </div>
      <button className="button button-ghost" type="button" onClick={onDismiss}>
        OK
      </button>
    </aside>
  );
}

type ProgressProps = {
  current: number;
  total: number;
  label: string;
};

export function Progress({ current, total, label }: ProgressProps) {
  const percent = total === 0 ? 0 : Math.min(100, Math.round((current / total) * 100));

  return (
    <div className="progress" aria-label={`${label}: ${current} sur ${total}`}>
      <div className="progress-line" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={current}>
        <span style={{ width: `${percent}%` }} />
      </div>
      <p className="microcopy">
        {label} {current}/{total}
      </p>
    </div>
  );
}
