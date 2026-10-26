import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <section className="wrap" style={{ paddingBlock: "200px 120px", minHeight: "70vh" }}>
      <p className="eyebrow">
        <span className="num">404</span> העמוד לא נמצא
      </p>
      <h1 style={{ fontSize: "var(--t-3xl)", fontWeight: 500, marginTop: "1.5rem" }}>הדף שחיפשתם לא קיים.</h1>
      <Link className="link-u" to="/" style={{ marginTop: "2rem" }}>
        חזרה לעמוד הבית
      </Link>
    </section>
  );
}
