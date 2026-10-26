import { Calendar, Cart, Check } from "./Icons";
import "./ServiceDemos.css";

/* Looping illustrations for the service cards. Pure CSS animation, paused
   unless the card is the active one (.is-active on an ancestor). */

export function SiteDemo() {
  return (
    <div className="sd sd--site" aria-hidden="true">
      <div className="sd__chrome">
        <i />
        <i />
        <i />
        <span className="ltr">yourbusiness.co.il</span>
      </div>
      <div className="sd-site__viewport">
        <div className="sd-site__page">
          <div className="sd-site__hero">
            <b>הסיפור שלכם,</b>
            <b>במסך הראשון.</b>
            <span className="sd-site__cta">לתיאום שיחה</span>
          </div>
          <div className="sd-site__band">
            <span />
            <span />
            <span />
          </div>
          <div className="sd-site__split">
            <span className="img" />
            <span className="txt">
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="sd-site__band sd-site__band--dark">
            <span />
            <span />
          </div>
          <div className="sd-site__form">
            <i />
            <i />
            <span>שליחה</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StoreDemo() {
  return (
    <div className="sd sd--store" aria-hidden="true">
      <div className="sd__chrome">
        <i />
        <i />
        <i />
        <span className="sd-store__cart">
          <Cart />
          <b className="c0">0</b>
          <b className="c1">1</b>
        </span>
      </div>
      <div className="sd-store__body">
        <div className="sd-store__grid">
          <div className="sd-store__p">
            <span className="ph" />
            <b>מוצר א׳</b>
          </div>
          <div className="sd-store__p sd-store__p--pick">
            <span className="ph" />
            <b>מוצר ב׳</b>
            <span className="add">הוספה לסל</span>
            <span className="added">
              <Check /> בסל
            </span>
          </div>
          <div className="sd-store__p">
            <span className="ph" />
            <b>מוצר ג׳</b>
          </div>
        </div>
        <div className="sd-store__order">
          <b>הזמנה לדוגמה</b>
          <span className="row">
            <i />
            מוצר ב׳ × 1
          </span>
          <span className="row muted">משלוח עד הבית</span>
          <span className="status">
            <Check /> ההזמנה התקבלה
          </span>
        </div>
      </div>
      <span className="sd__cursor" />
    </div>
  );
}

export function CrmDemo() {
  return (
    <div className="sd sd--crm" aria-hidden="true">
      <div className="sd-crm__toast">
        <b>פנייה חדשה מהאתר</b>
        <span>טופס “צור קשר”</span>
      </div>
      <div className="sd-crm__board">
        <div className="sd-crm__col">
          <b>פניות</b>
          <span className="ghost" />
        </div>
        <div className="sd-crm__col">
          <b>לקוח</b>
          <span className="ghost" />
        </div>
        <div className="sd-crm__col">
          <b>פגישה</b>
          <span className="ghost" />
        </div>
        <div className="sd-crm__card">
          <span className="av">ל</span>
          <span className="lines">
            <i />
            <i />
          </span>
          <span className="meet">
            <Calendar /> יום ג׳ · 11:00
          </span>
        </div>
      </div>
      <div className="sd-crm__task">
        <span className="box">
          <Check />
        </span>
        משימה: לשלוח הצעת מחיר
      </div>
    </div>
  );
}
