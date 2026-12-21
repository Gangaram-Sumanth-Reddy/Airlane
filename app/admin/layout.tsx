import type { Metadata } from "next";
import styles from "./operations.module.css";

export const metadata: Metadata = { title: "Airlane Operations", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={styles.boundary}>{children}</div>;
}
