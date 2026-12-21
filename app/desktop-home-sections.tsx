import {ManagedMedia} from "./managed-copy";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  ArrowDownToLine, CarFront, CreditCard, Headphones, Plane, Plus,
} from "lucide-react";
import { BrandMark } from "./brand-mark";
import { HomeTestimonials } from "./home-testimonials";
import styles from "./desktop-home.module.css";

const services = [
  { title: "Airport Pickup", detail: "From arrivals to your door.", image: "service-pickup-suv.webp" },
  { title: "Airport Drop", detail: "From your door to departures.", image: "service-drop-sedan.webp" },
] as const;

const offers = [
  {
    title: "Find your driver at arrivals",
    detail: "Once you’ve collected your bags in Bengaluru, call or message your assigned driver to agree on a meeting point.",
    image: "offer-terminal-pickup.webp",
    alt: "A traveller waves to her driver at the arrivals curb.",
  },
  {
    title: "Compare airport fares",
    detail: "See the estimated cost of a sedan, SUV or Tempo Traveller for your trip before you choose your ride.",
    image: "offer-fare-estimate.webp",
    alt: "A traveller checks her phone while waiting at the terminal.",
  },
  {
    title: "Travel together",
    detail: "Book a six-seat SUV for a family trip or a 12-seat Tempo Traveller when the whole group is flying.",
    image: "offer-friends-at-arrivals.webp",
    alt: "Three friends with luggage meet beside a minibus at the airport.",
  },
];

const highlights = [
  { title: "T1 & T2", secondLine: "transfers", icon: Plane },
  { title: "Driver details", icon: CarFront },
  { title: "Booking support", icon: Headphones },
  { title: "Fare estimates", icon: CreditCard },
];

const fleet = [
  { name: "Sedan", image: "vehicles/sedan.png", detail: "4 passengers · 2 bags" },
  { name: "SUV", image: "vehicles/suv.png", detail: "6 passengers · 4 bags" },
  { name: "Premium", image: "vehicles/premium.webp", detail: "Available on request" },
  { name: "Tempo Traveller", image: "vehicles/tempo-traveller.png", detail: "12 passengers · 8 bags" },
] as const;

import type {PublicWebsite} from "@/lib/platform/public-site";
export function DesktopHomeSections({website}:{website?:PublicWebsite}) {
  return <div className={styles.sections}>
    <section id="services" className={styles.services} aria-labelledby="services-heading">
      <h2 id="services-heading" className={styles.heading}>{website?.copy.services?.title || "Our Services & Fleet"}</h2>
      {website?.copy.services && <div style={{gridColumn:"1 / -1"}}><p>{website.copy.services.body}</p><ManagedMedia copy={website.copy.services}/></div>}
      {!website?.copy.services?.options?.items?.length && services.map(({ title, detail, image }) => (
        <article key={title} className={styles.service}>
          <div className={styles.serviceCopy}>
            <h3>{title}</h3>
            <p>{detail}</p>
          </div>
          <Image className={styles.serviceCar} src={'/images/vehicles/' + image} alt=""
            width={720} height={360} sizes="(min-width: 1280px) 278px, 22vw"/>
        </article>
      ))}
      <div id="fleet" className={styles.fleet}>
        <h3>Our fleet</h3>
        <ul className={styles.vehicles}>
          {fleet.map(({ name, image, detail }) => (
            <li key={name}>
              <span className={styles.vehiclePhoto}><Image src={'/images/' + image} alt="" width={400} height={200} sizes="(max-width: 900px) 41vw, (min-width: 1280px) 260px, 21vw"/></span>
              <span className={styles.vehicleInfo}><strong>{name}</strong><small>{detail}</small></span>
            </li>
          ))}
        </ul>
      </div>
    </section>

    <section id="what-we-offer" className={styles.offers} aria-labelledby="offers-heading">
      <div className={styles.offersInner}>
        <h2 id="offers-heading" className={styles.heading}>What we offer</h2>
        <div className={styles.offerGrid}>
          {offers.map(({ title, detail, image, alt }) => (
            <article key={title} className={styles.offer}>
              <Image src={'/images/' + image} alt={alt} width={856} height={856}
                sizes="(min-width: 1280px) 340px, 28vw"/>
              <h3>{title}</h3>
              <p>{detail}</p>
            </article>
          ))}
        </div>
      </div>
    </section>

    <HomeTestimonials reviews={website?.reviews}/>

    <section id="airport-travel" className={styles.easy} aria-labelledby="travel-heading">
      <div className={styles.travelPanel}>
        <div className={styles.terminal}>
          <Image src="/images/airport-departures-dawn.webp" alt="An ivory sedan at the departures curb beneath a sunlit terminal canopy" fill sizes="(min-width: 1280px) 590px, 50vw"/>
        </div>
        <div className={styles.travelCopy}>
          <h2 id="travel-heading">Airport Travel Made Easy</h2>
          <ul className={styles.highlights}>
            {highlights.map(({ title, secondLine, icon: Icon }) => (
              <li key={title}>
                <span className={styles.highlightIcon}><Icon aria-hidden="true"/></span>
                <span>{secondLine ? <><span className={styles.terminals}>{title}</span> {secondLine}</> : title}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>

    <ShortcutSection/>
  </div>;
}

type InstallRequest = Event & { prompt: () => Promise<unknown> };

function ShortcutSection() {
  const [installRequest, setInstallRequest] = useState<InstallRequest | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    const offerShortcut = (event: Event) => {
      if (!window.matchMedia("(min-width: 768px)").matches) return;
      event.preventDefault();
      setInstallRequest(event as InstallRequest);
    };
    const finishInstall = () => {
      setInstallRequest(null);
      setShowGuide(false);
      setInstalled(true);
    };
    window.addEventListener("beforeinstallprompt", offerShortcut);
    window.addEventListener("appinstalled", finishInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", offerShortcut);
      window.removeEventListener("appinstalled", finishInstall);
    };
  }, []);

  async function addShortcut() {
    if (!installRequest || showGuide) {
      setShowGuide(!showGuide);
      return;
    }
    setInstallRequest(null);
    try {
      await installRequest.prompt();
    } catch {
      setShowGuide(true);
    }
  }

  return <section id="get-airlane" className={styles.shortcutSection} aria-labelledby="shortcut-heading">
    <div className={styles.shortcutInner}>
      <h2 id="shortcut-heading" className={styles.heading}>Airlane, one tap away</h2>
      <div className={styles.shortcutCards}>
        <article className={styles.shortcutCard}>
          <div className={styles.webTile} aria-hidden="true"><BrandMark decorative/><span><Plus size={14}/></span></div>
          <div>
            <h3>Website shortcut</h3>
            <p>Open Airlane straight from your home screen or desktop.</p>
            {installed ? <span role="status" className={styles.installed}>Shortcut added</span> :
              <button type="button" className={styles.shortcutAction} onClick={addShortcut}
                aria-expanded={installRequest && !showGuide ? undefined : showGuide} aria-controls="shortcut-guide">
                <ArrowDownToLine size={16} aria-hidden="true"/>
                {showGuide ? "Hide shortcut steps" : installRequest ? "Add shortcut" : "Show shortcut steps"}
              </button>}
          </div>
        </article>
        <article className={styles.shortcutCard}>
          <div className={styles.phoneTile} aria-hidden="true"><BrandMark decorative/></div>
          <div>
            <h3>Airlane mobile app</h3>
            <p>Book and manage your rides on the website while we build the app.</p>
            <span className={styles.comingSoon}>Coming soon</span>
          </div>
        </article>
      </div>
      <div className={styles.shortcutGuide} id="shortcut-guide" hidden={!showGuide}>
        <h3>Save Airlane in your browser</h3>
        <dl>
          <div><dt>Safari on iPhone or iPad</dt><dd>Tap Share, choose <b>Add to Home Screen</b>, then Add.</dd></div>
          <div><dt>Chrome on Android</dt><dd>Open the menu and choose <b>Add to Home screen</b> or <b>Install and create shortcut</b>. Follow the prompts to add Airlane.</dd></div>
          <div><dt>Safari on Mac</dt><dd>On macOS Sonoma or later, choose <b>Add to Dock</b> from the File menu, then Add.</dd></div>
          <div><dt>Chrome on a computer</dt><dd>Open the menu, choose <b>Cast, save, and share</b>, then <b>Create shortcut</b>.</dd></div>
        </dl>
        <p>Using another browser? Bookmark this page in its menu.</p>
      </div>
    </div>
  </section>;
}
