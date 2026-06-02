import { BrandMark } from "../../../src/features/room/components";

type RejectedContentAdminRow = {
  contentHash: string;
  context: string;
  reason: string;
  categories: string[];
};

export default function SafetyAdminPage() {
  const view = {
    reports: [
      {
        reportToken: "report_demo",
        roomToken: "room_demo",
        reporterAlias: "alias_lina",
        reportedAlias: "alias_sami",
        reason: "Pseudo douteux",
        status: "reviewed"
      }
    ],
    rejectedContent: [] as RejectedContentAdminRow[],
    blockedRooms: [
      {
        roomToken: "room_blocked_demo",
        reason: "Signalements repetes en attente de revue."
      }
    ],
    auditLogs: [
      {
        action: "room_blocked",
        adminAlias: "admin_demo",
        targetToken: "room_blocked_demo"
      },
      {
        action: "report_reviewed",
        adminAlias: "admin_demo",
        targetToken: "report_demo"
      }
    ],
    humanReviewNotes: [
      "Les cas 'review' et les appels utilisateur doivent etre relus humainement avant sanction durable.",
      "Les faux positifs sur insultes legeres ou blagues de groupe doivent etre classes sans bloquer la room.",
      "Les rooms bloquees doivent etre reevaluees si le signalement vient d'un conflit entre participants."
    ]
  } as const;

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <BrandMark />
        <p className="eyebrow">trust & safety</p>
        <h1>Backoffice MVP</h1>
      </header>

      <section className="admin-grid" aria-label="Files de moderation">
        <article className="admin-panel">
          <h2>Reports</h2>
          {view.reports.map((report) => (
            <div className="admin-row" key={report.reportToken}>
              <strong>{report.reason}</strong>
              <span>{report.roomToken}</span>
              <span>{report.reporterAlias} vers {report.reportedAlias ?? "room"}</span>
              <span>{report.status}</span>
            </div>
          ))}
        </article>

        <article className="admin-panel">
          <h2>Contenus rejetes</h2>
          {view.rejectedContent.length === 0 ? (
            <p className="microcopy">Aucun rejet en file.</p>
          ) : (
            view.rejectedContent.map((content) => (
              <div className="admin-row" key={content.contentHash}>
                <strong>{content.context}</strong>
                <span>{content.reason}</span>
                <span>{content.categories.join(", ")}</span>
              </div>
            ))
          )}
        </article>

        <article className="admin-panel">
          <h2>Rooms bloquees</h2>
          {view.blockedRooms.map((room) => (
            <div className="admin-row" key={room.roomToken}>
              <strong>{room.roomToken}</strong>
              <span>{room.reason}</span>
            </div>
          ))}
        </article>
      </section>

      <section className="admin-panel" aria-label="Audit admin">
        <h2>Audit</h2>
        {view.auditLogs.map((log) => (
          <div className="admin-row" key={`${log.action}-${log.targetToken}`}>
            <strong>{log.action}</strong>
            <span>{log.adminAlias}</span>
            <span>{log.targetToken}</span>
          </div>
        ))}
      </section>

      <section className="admin-panel" aria-label="Revue humaine">
        <h2>Revue humaine requise</h2>
        <ul>
          {view.humanReviewNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
