import {ManagedMedia} from "./managed-copy";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, CarFront, Luggage, MapPin, MessageCircle, Users } from "lucide-react";
import { vehicleDetails } from "@/lib/vehicle-details";
import styles from "./desktop-about.module.css";

const rideDetails = [
  { icon: MapPin, title: "Set your pickup", text: "Choose your terminal, city address and pickup time for either direction." },
  { icon: CarFront, title: "Review the estimate", text: "Compare cars and check the estimated fare before you confirm. You can book without paying online." },
  { icon: MessageCircle, title: "Meet your driver", text: "Once your driver is assigned, call or message them to agree on a meeting spot." },
];

const travellers = [
  {
    title: "Solo travellers", vehicle: "Sedan", image: "solo",
    alt: "A paper-cut traveller wheels an orange suitcase towards a waiting sedan.",
    text: "Flying out early? Set your pickup the night before. A sedan has room for your cabin bag and a checked suitcase.",
  },
  {
    title: "Families", vehicle: "SUV", image: "family-airport-walk",
    alt: "A family walks with a rolling suitcase towards their SUV outside the terminal.",
    text: "Book one SUV for the family airport run. Count every passenger, including children, and leave boot space for the return trip.",
  },
  {
    title: "Groups", vehicle: "Tempo Traveller", image: "group",
    alt: "Four friends with travel bags gather at the open door of a minibus.",
    text: "Pick one meeting spot at arrivals. Friends or colleagues can load their bags and head into Bengaluru together in one vehicle.",
  },
] as const;

import type {SiteCopy} from "@/lib/platform/public-site";
export function AboutPage({copy,company}:{copy?:SiteCopy;company?:{companyDescription?:string;businessAddress?:string;companyWebsite?:string}}) {
  return <main className={styles.page}>
    <div className={styles.inner}>
      <a className={styles.mobileBack} href="/profile"><ArrowLeft size={17} aria-hidden="true"/> Profile</a>

      <section className={styles.ticket} aria-labelledby="about-title">
        <div className={styles.intro}>
          <p className={styles.eyebrow}>About Airlane</p>
          <h1 id="about-title">{copy?.title || <>Between city<br/>and <em>sky</em></>}</h1>
          <p className={styles.lead}>{copy?.body || "We arrange airport rides across Bengaluru, from the early drive to departures to the pickup that brings you home."}</p><ManagedMedia copy={copy}/>{company?.companyDescription && <p>{company.companyDescription}</p>}{company?.businessAddress && <address>{company.businessAddress}</address>}{company?.companyWebsite && <a href={company.companyWebsite}>Company website</a>}
        </div>
        <figure className={styles.terminal}>
          <Image src="/images/airport-departures-dawn.webp" alt="A car pulls up beneath the sweeping roof of Bengaluru’s airport terminal."
            fill sizes="(max-width: 700px) 95vw, (min-width: 1280px) 600px, 50vw" loading="eager"/>
          <figcaption className={styles.caption}>
            <strong>BLR</strong>
            <span>Kempegowda International Airport<small>Terminals 1 &amp; 2</small></span>
          </figcaption>
        </figure>
      </section>

      <section className={styles.details} aria-labelledby="about-ride">
        <h2 id="about-ride">Before you ride</h2>
        <ol className={styles.steps}>
          {rideDetails.map(({ icon: Icon, title, text }) => <li key={title}>
            <div className={styles.stop}><Icon size={21} strokeWidth={1.7} aria-hidden="true"/></div>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>)}
        </ol>
      </section>
    </div>

    <section className={styles.riders} aria-labelledby="about-travellers">
      <div className={styles.inner}>
        <div className={styles.riderHeading}>
          <h2 id="about-travellers">Who we drive</h2>
          <a href="/#fleet">Compare vehicles <ArrowUpRight size={16} aria-hidden="true"/></a>
        </div>
        <ul className={styles.gallery}>
          {travellers.map(({ title, text, vehicle, image, alt }) => <li key={vehicle}>
            <div className={styles.portrait}>
              <Image src={'/images/travellers/' + image + '.webp'} alt={alt} fill
                sizes="(max-width: 540px) calc(100vw - 34px), (max-width: 800px) 39vw, (min-width: 1280px) 365px, 30vw"/>
            </div>
            <div className={styles.travellerCopy}>
              <h3>{title}</h3><p>{text}</p>
              <div className={styles.vehicleSpecs}>
                <strong>{vehicle}</strong>
                <span><Users size={15} aria-hidden="true"/>{vehicleDetails[vehicle].seats} seats</span>
                <span><Luggage size={15} aria-hidden="true"/>{vehicleDetails[vehicle].bags} bags</span>
              </div>
            </div>
          </li>)}
        </ul>
        <div className={styles.mobileInfo}>
          <nav aria-label="Airlane information">
            <a href="/help-support">Help &amp; Support</a>
            <a href="/terms-and-conditions">Terms &amp; Conditions</a>
            <a href="/privacy-policy">Privacy Policy</a>
          </nav>
          <small>App version 1.0.0</small>
        </div>
      </div>
    </section>
  </main>;
}
