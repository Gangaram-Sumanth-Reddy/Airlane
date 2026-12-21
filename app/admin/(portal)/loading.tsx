import s from "../operations.module.css";
export default function Loading() {
  return <div className={s.loading} role="status"><span/>Loading workspace…</div>;
}
