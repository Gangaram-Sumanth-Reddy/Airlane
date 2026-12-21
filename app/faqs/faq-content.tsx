import Image from "next/image";
import { ArrowLeft, ArrowUpRight, ChevronDown } from "lucide-react";
import { rideFaqs } from "../ride-faqs";
import styles from "./faqs.module.css";

export function FaqContent({items=rideFaqs,title="Frequently asked questions"}:{items?:typeof rideFaqs;title?:string}) {
  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <a className={styles.mobileHome} href="/"><ArrowLeft size={16} aria-hidden="true"/> Home</a>
        <h1>{title}</h1>
        <div className={styles.layout}>
          <section className={styles.questions} aria-label="Airport ride questions">
            {items.map(({ question, answer }) => (
              <details key={question} name="airlane-ride-faq">
                <summary>{question}<ChevronDown size={19} aria-hidden="true"/></summary>
                <p>{answer}</p>
              </details>
            ))}
          </section>
          <aside className={styles.support} aria-labelledby="faq-support-title">
            <div className={styles.supportCopy}>
              <h2 id="faq-support-title">Need help with your ride?</h2>
              <p>Have your booking ID handy so the Airlane team can find your trip.</p>
              <a href="/contact">Contact Airlane <ArrowUpRight size={16} aria-hidden="true"/></a>
            </div>
            <div className={styles.photo}>
              <Image src="/images/airport-departures-dawn.webp" fill sizes="(max-width: 767px) 100vw, 380px" alt=""/>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
