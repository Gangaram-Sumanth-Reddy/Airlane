import Link from "next/link";
import { Empty } from "../operations-ui";
import s from "../operations.module.css";
export default function MissingBooking() {
  return <section className={s.panel}><Empty title="Booking not found"><Link className={s.textLink} href="/admin/bookings">Return to booking records</Link></Empty></section>;
}
