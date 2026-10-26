import type { Project } from "../data/content";
import "./Mockups.css";

/* Interface mockups drawn in HTML/CSS, so they stay sharp at any size.
   Everything inside is sized in container units of the screen. */

function Studio() {
  return (
    <div className="mk mk--studio">
      <div className="mk__top">
        <span className="mk__logo">סטודיו · אדריכלות</span>
        <span className="mk__links">
          <i />
          <i />
          <i />
        </span>
      </div>
      <div className="mk-studio__hero">
        <div className="mk-studio__title">
          <b>בתים</b>
          <b>שנבנים</b>
          <b>סביב אור.</b>
        </div>
        <div className="mk-studio__build" aria-hidden="true">
          <span className="b1" />
          <span className="b2" />
          <span className="b3" />
          <span className="sun" />
        </div>
      </div>
      <div className="mk-studio__row">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function Store() {
  return (
    <div className="mk mk--store">
      <div className="mk__top">
        <span className="mk__logo">בית קלייה</span>
        <span className="mk__cart">סל · 2</span>
      </div>
      <div className="mk-store__grid">
        {["אתיופיה", "קולומביה", "ברזיל"].map((n, i) => (
          <div className={`mk-store__item ${i === 1 ? "is-picked" : ""}`} key={n}>
            <span className="bag" />
            <b>{n}</b>
            <i>250 גרם · פולים</i>
            <em>{i === 1 ? "נוסף לסל" : "הוספה לסל"}</em>
          </div>
        ))}
      </div>
    </div>
  );
}

function Clinic() {
  const slots = [
    [1, 0, 1, 1, 0],
    [0, 1, 1, 0, 1],
    [1, 1, 0, 2, 1],
    [0, 1, 1, 1, 0],
  ];
  return (
    <div className="mk mk--clinic">
      <div className="mk__top">
        <span className="mk__logo">זימון תור</span>
        <span className="mk__links">
          <i />
          <i />
        </span>
      </div>
      <div className="mk-clinic__body">
        <div className="mk-clinic__days">
          {["א׳", "ב׳", "ג׳", "ד׳", "ה׳"].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="mk-clinic__slots">
          {slots.flat().map((v, i) => (
            <span key={i} className={v === 2 ? "is-picked" : v ? "is-free" : ""} />
          ))}
        </div>
        <div className="mk-clinic__confirm">
          <b>יום ד׳ · 10:30</b>
          <i>אישור התור</i>
        </div>
      </div>
    </div>
  );
}

function Crm() {
  const cols = [
    { h: "פניות חדשות", n: 3 },
    { h: "הצעת מחיר", n: 2 },
    { h: "בביצוע", n: 2 },
  ];
  return (
    <div className="mk mk--crm">
      <div className="mk__top">
        <span className="mk__logo">לקוחות</span>
        <span className="mk__cart">+ ליד</span>
      </div>
      <div className="mk-crm__board">
        {cols.map((c, ci) => (
          <div className="mk-crm__col" key={c.h}>
            <b>{c.h}</b>
            {Array.from({ length: c.n }).map((_, i) => (
              <span key={i} className={ci === 0 && i === 0 ? "is-new" : ""}>
                <i />
                <i />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function MockScreen({ visual }: { visual: Project["visual"] }) {
  switch (visual) {
    case "studio":
      return <Studio />;
    case "store":
      return <Store />;
    case "clinic":
      return <Clinic />;
    case "crm":
      return <Crm />;
  }
}

/** laptop + phone cluster, floating */
export function DeviceCluster({ project, vtName }: { project: Project; vtName?: string }) {
  return (
    <div className="devices" data-tone={project.tone}>
      <div className="devices__laptop">
        <div className="devices__screen" style={vtName ? { viewTransitionName: vtName } : undefined}>
          <MockScreen visual={project.visual} />
        </div>
        <div className="devices__base" />
      </div>
      <div className="devices__phone">
        <div className="devices__phone-screen">
          <MockScreen visual={project.visual} />
        </div>
      </div>
    </div>
  );
}
