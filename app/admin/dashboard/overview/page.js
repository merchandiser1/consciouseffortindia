import Link from "next/link";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { requireAdmin } from "@/app/lib/admin/adminAuth";
import { connectDB } from "@/app/lib/connection/db";
import { setStatus } from "@/app/lib/admin/actions";
import Application from "@/app/models/Application";
import admin from "../admin.module.css";
import styles from "./overview.module.css";

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const sans = Jost({ subsets: ["latin"], weight: ["400", "500", "600"] });

// ⚠️ Apne overview page ka sahi URL yahan daalo
const BASE = "/admin/dashboard/overview";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "—";

const STATUS = {
  pending: { label: "Under review", cls: admin.badgePending },
  shortlisted: { label: "Shortlisted", cls: admin.badgePending },
  approved: { label: "Approved", cls: admin.badgeApproved },
  rejected: { label: "Rejected", cls: admin.badgeRejected },
};

const PAY = {
  paid: { label: "Paid", cls: admin.badgeApproved },
  pending: { label: "Payment pending", cls: admin.badgePending },
};

const catOpen = (url) => `/api/admin/catalogue?url=${encodeURIComponent(url)}`;
const catDownload = (url) => `${catOpen(url)}&download=1`;

const ICONS = {
  file: <><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V3.5z" /><path d="M14 3.5V8h4M10 12h5M10 16h5" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  check: <><circle cx="12" cy="12" r="8.5" /><path d="M8 12.5l2.7 2.7L16 9.5" /></>,
  cross: <><circle cx="12" cy="12" r="8.5" /><path d="M9 9l6 6M15 9l-6 6" /></>,
  wallet: <><rect x="3.5" y="6" width="17" height="13" rx="2.5" /><path d="M16 12.5h2M3.5 9.5h13" /></>,
  rupee: <path d="M7 4h11M7 9h11M7 4c6 0 8 2 8 5s-2 5-8 5l7 6" />,
};

/* ---------- small icons for popup ---------- */
const Ic = ({ children, size = 16, sw = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const ICheck = () => (<Ic sw={2.4}><polyline points="5 12 10 17 19 7" /></Ic>);
const IX = ({ size }) => (<Ic size={size} sw={2.2}><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></Ic>);
const IDown = () => (<Ic><path d="M12 3v12" /><polyline points="7 11 12 16 17 11" /><path d="M4 20h16" /></Ic>);
const IFile = () => (<Ic><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></Ic>);
const IUndo = () => (<Ic><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></Ic>);
const IPin = () => (<Ic size={15}><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Ic>);

const Row = ({ k, children }) => (
  <div>
    <dt>{k}</dt>
    <dd>{children}</dd>
  </div>
);

function StatusForm({ id, status, className, children }) {
  return (
    <form action={setStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button type="submit" className={className}>{children}</button>
    </form>
  );
}

export default async function OverviewPage({ searchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const viewId = sp?.view ? String(sp.view) : "";

  await connectDB();

  const [total, pending, approved, rejected, payPending, payDone, paidAgg, docs] =
    await Promise.all([
      Application.countDocuments({}),
      Application.countDocuments({ status: { $in: ["pending", "shortlisted"] } }),
      Application.countDocuments({ status: "approved" }),
      Application.countDocuments({ status: "rejected" }),
      Application.countDocuments({ "payment.status": "pending" }),
      Application.countDocuments({ "payment.status": "paid" }),
      Application.aggregate([
        { $match: { "payment.status": "paid" } },
        { $group: { _id: null, sum: { $sum: "$payment.amount" } } },
      ]),
      Application.find({}).sort({ createdAt: -1 }).limit(6).lean(),
    ]);

  const revenue = paidAgg[0]?.sum || 0;

  const cards = [
    { label: "Total Applications", value: total, icon: "file", tone: "tTotal" },
    { label: "In Review", value: pending, icon: "clock", tone: "tReview" },
    { label: "Approved", value: approved, icon: "check", tone: "tOk" },
    { label: "Rejected", value: rejected, icon: "cross", tone: "tBad" },
    { label: "Payments Pending", value: payPending, icon: "wallet", tone: "tPay" },
    { label: "Payments Done", value: payDone, icon: "check", tone: "tOk" },
    { label: "Revenue (Paid)", value: inr(revenue), icon: "rupee", tone: "tOk" },
  ];

  const recent = docs.map((a) => ({
    id: String(a._id),
    brand: a.brand || "",
    eventTitle: a.eventTitle || "",
    status: a.status || "pending",
    name: a.name || "",
    email: a.email || "",
    phone: a.phone || "",
    website: a.website || "",
    message: a.message || "",
    location: a.location || "",
    createdAt: a.createdAt ? new Date(a.createdAt).toISOString() : null,
    catalogueUrl: a.catalogueUrl || "",
    imageUrls: a.imageUrls || [],
    payment: a.payment
      ? {
          status: a.payment.status || "",
          amount: a.payment.amount || 0,
          method: a.payment.method || "",
          txnId: a.payment.txnId || "",
          paidAt: a.payment.paidAt ? new Date(a.payment.paidAt).toISOString() : null,
        }
      : null,
  }));

  const open = viewId ? recent.find((a) => a.id === viewId) : null;

  return (
    <div className={sans.className}>
      <header className={admin.pageHead}>
        <h1 className={admin.pageTitle}>Overview</h1>
        <p className={admin.pageSub}>A quick look at applications and revenue.</p>
      </header>

      <div className={styles.grid}>
        {cards.map((c) => (
          <div key={c.label} className={styles.stat}>
            <span className={`${styles.tile} ${styles[c.tone]}`}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {ICONS[c.icon]}
              </svg>
            </span>
            <p className={styles.label}>{c.label}</p>
            <p className={styles.value}>{c.value}</p>
          </div>
        ))}
      </div>

      <h2 className={admin.sectionTitle}>Recent Applications</h2>

      {recent.length === 0 ? (
        <div className={admin.empty}>No applications yet.</div>
      ) : (
        <ul className={`${admin.list} ${styles.recent}`}>
          {recent.map((a) => {
            const st = STATUS[a.status] || STATUS.pending;
            const pay = a.payment?.status ? PAY[a.payment.status] : null;
            return (
              <li key={a.id} className={admin.card}>
                <div className={admin.cardTop}>
                  <div>
                    <h3 className={admin.cardBrand}>{a.brand}</h3>
                    <p className={admin.cardEvent}>{a.eventTitle}</p>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    <span className={`${admin.badge} ${st.cls}`}>{st.label}</span>
                    {pay && <span className={`${admin.badge} ${pay.cls}`}>{pay.label}</span>}
                  </div>
                </div>

                <div className={admin.actions}>
                  <Link href={`${BASE}?view=${a.id}`} scroll={false} className={admin.btnGhost}>
                    View
                  </Link>

                  {a.status !== "approved" && (
                    <form action={setStatus}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="status" value="approved" />
                      <button type="submit" className={admin.btnDark}>Approve</button>
                    </form>
                  )}
                  {a.status !== "rejected" && a.payment?.status !== "paid" && (
                    <form action={setStatus}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="status" value="rejected" />
                      <button type="submit" className={admin.btnDanger}>Reject</button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* ---------- VIEW MODAL ---------- */}
      {open && (() => {
        const a = open;
        const isPaid = a.payment?.status === "paid";
        const payLabel = !a.payment?.status
          ? "—"
          : (PAY[a.payment.status] || {}).label || "—";
        const wa = a.phone.replace(/\D/g, "");
        const web = a.website
          ? /^https?:\/\//i.test(a.website) ? a.website : `https://${a.website}`
          : "";
        return (
          <div className={styles.modalBg}>
            <Link href={BASE} scroll={false} className={styles.backdrop} aria-label="Close" />
            <div className={styles.modal} role="dialog" aria-modal="true">
              <Link href={BASE} scroll={false} className={styles.close} aria-label="Close">
                <IX size={16} />
              </Link>

              <p className={styles.mEvent}><IPin /> {a.eventTitle}</p>
              <h2 className={`${styles.modalTitle} ${serif.className}`}>{a.brand}</h2>
              <span className={`${styles.badge} ${styles["b_" + a.status]}`}>{a.status}</span>

              <div className={styles.contactRow}>
                {a.email && <a href={`mailto:${a.email}`} className={styles.mGhost}>Email</a>}
                {a.phone && <a href={`tel:${a.phone}`} className={styles.mGhost}>Call</a>}
                {wa && (
                  <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className={styles.mGhost}>
                    WhatsApp
                  </a>
                )}
              </div>

              <dl className={styles.modalGrid}>
                <Row k="Full Name">{a.name || "—"}</Row>
                <Row k="Email">{a.email || "—"}</Row>
                <Row k="Phone">{a.phone || "—"}</Row>
                <Row k="Website / Instagram">
                  {a.website ? (
                    <a href={web} target="_blank" rel="noopener noreferrer" className={styles.textLink}>
                      {a.website}
                    </a>
                  ) : "—"}
                </Row>
                <Row k="Applied On">{fmtDate(a.createdAt)}</Row>
                <Row k="Booth">{a.location || "—"}</Row>
                <Row k="Payment">{payLabel}</Row>
                {isPaid && (
                  <>
                    <Row k="Amount">
                      {inr(a.payment.amount)}
                      {a.payment.method ? ` · ${a.payment.method.toUpperCase()}` : ""}
                    </Row>
                    <Row k="Txn ID">{a.payment.txnId || "—"}</Row>
                    <Row k="Paid On">{fmtDate(a.payment.paidAt)}</Row>
                  </>
                )}
              </dl>

              <h4 className={styles.sec}>Message</h4>
              <p className={styles.msg}>{a.message || "No message."}</p>

              <h4 className={styles.sec}>Catalogue</h4>
              {a.catalogueUrl ? (
                <div className={styles.mActions}>
                  <a href={catOpen(a.catalogueUrl)} target="_blank" rel="noopener noreferrer" className={styles.mGhost}>
                    <IFile /> Open catalogue
                  </a>
                  <a href={catDownload(a.catalogueUrl)} className={styles.mGhost}>
                    <IDown /> Download
                  </a>
                </div>
              ) : (
                <p className={styles.note}>No catalogue uploaded.</p>
              )}

              <h4 className={styles.sec}>Images ({a.imageUrls.length})</h4>
              {a.imageUrls.length > 0 ? (
                <div className={styles.gallery}>
                  {a.imageUrls.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="Uploaded" loading="lazy" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className={styles.note}>No images uploaded.</p>
              )}

              <div className={styles.modalActions}>
                {a.status !== "approved" && (
                  <StatusForm id={a.id} status="approved" className={styles.mOk}>
                    <ICheck /> Approve
                  </StatusForm>
                )}
                {a.status !== "rejected" && !isPaid && (
                  <StatusForm id={a.id} status="rejected" className={styles.mBad}>
                    <IX /> Reject
                  </StatusForm>
                )}
                {a.status !== "pending" && !isPaid && (
                  <StatusForm id={a.id} status="pending" className={styles.mGhost}>
                    <IUndo /> Reset to Pending
                  </StatusForm>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}