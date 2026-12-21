"use client";
import s from "../operations.module.css";
export default function PortalError() {
  return <section className={s.panel}><div className={s.empty} role="alert"><strong>Unable to load this workspace view</strong>
    <p>Check your connection and try loading the records again.</p><button className={s.quietButton} onClick={() => window.location.reload()}>Try again</button></div></section>;
}
