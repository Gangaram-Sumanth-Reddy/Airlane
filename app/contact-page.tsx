import {useState,type FormEvent,type ReactNode} from "react";
import {
  ArrowRight, CalendarCheck, ChevronRight, Headphones, Mail, MapPin, Phone,
  Plane, ReceiptText,
} from "lucide-react";
import styles from "./contact-page.module.css";

type ContactProps = {
  support: { company?: string; supportPhone: string; supportEmail: string; whatsapp: string };
  whatsappMark: ReactNode;
  onLookup: () => void;
};

const topics = ["Booking enquiry", "Change or cancel a ride", "Driver or pickup details", "Fare enquiry", "Passenger complaint", "Lost and found", "Other"];
const helpTopics = [
  { icon: CalendarCheck, title: "Booking changes", detail: "Dates and cancellations" },
  { icon: Plane, title: "Terminal guidance", detail: "Bengaluru T1 and T2" },
  { icon: ReceiptText, title: "Fare questions", detail: "Estimates and vehicles" },
  { icon: Headphones, title: "Pickup assistance", detail: "Meeting your driver" },
];

export function ContactPage({ support, whatsappMark, onLookup }: ContactProps) {
  const [feedback,setFeedback]=useState(""),[busy,setBusy]=useState(false);
  const contacts = [
    { title: "Email us", detail: support.supportEmail, href: "mailto:" + support.supportEmail, icon: <Mail/> },
    { title: "Service area", detail: "Bengaluru, Karnataka, India", href: "https://www.google.com/maps/search/?api=1&query=Bengaluru%2C+Karnataka%2C+India", icon: <MapPin/>, external: true },
  ];

  async function composeMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const phone = form.elements.namedItem("phone") as HTMLInputElement;
    if (!/^\d{7,15}$/.test(phone.value.replace(/[\s()+-]/g, ""))) {
      phone.setCustomValidity("Enter a phone number with 7 to 15 digits.");
      phone.reportValidity();
      return;
    }

    const data = new FormData(form);
    setBusy(true);setFeedback("");
    try{const r=await fetch("/api/passenger/enquiry",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(data))}),result=await r.json();if(!r.ok)throw Error(result.error);form.reset();setFeedback("Enquiry received. Your reference is "+result.id);}
    catch(e){setFeedback(e instanceof Error?e.message:"Please try again.");}finally{setBusy(false);}
  }

  return <div className={styles.page}>
    <section className={styles.hero} aria-label="Contact Airlane">
      <div className={styles.heroArt} aria-hidden="true"/>
      <div className={styles.inner}>
        <span className={styles.eyebrow}>Contact us</span>
        <h1>Get in touch with {support.company || "Airlane"}</h1>
        <p>Have a question about your airport ride? Get help with a booking, a fare, or your pickup.</p>
      </div>
    </section>

    <div className={styles.body}>
      <div className={styles.columns}>
        <div className={styles.options}>
          <div className={styles.quickLinks}>
            <a href={"tel:" + support.supportPhone.replace(/\s/g, "")} aria-label={"Call us at " + support.supportPhone}>
              <Phone aria-hidden="true"/>Call us
            </a>
            <a href={"https://wa.me/" + support.whatsapp} target="_blank" rel="noreferrer" className={styles.whatsapp}>
              {whatsappMark}WhatsApp
            </a>
          </div>
          {contacts.map(({ title, detail, href, icon, external }) => (
            <a className={styles.option} key={title} href={href}
              target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined}>
              <span className={styles.optionIcon} aria-hidden="true">{icon}</span>
              <span><strong>{title}</strong><small>{detail}</small></span>
              <ChevronRight size={18} aria-hidden="true"/>
            </a>
          ))}
          <button className={styles.assistance} type="button" onClick={onLookup}>
            <strong>Booking assistance</strong>
            <span>Find a ride with your booking ID.</span>
            <span className={styles.findBooking}>Find my booking <ArrowRight size={15} aria-hidden="true"/></span>
          </button>
        </div>

        <form className={styles.form} onSubmit={composeMessage}>
          <div>
            <h2>Send us a message</h2>
            <p>Our support team will review your enquiry.</p>
          </div>
          <div className={styles.fields}>
            <label><span>Full name <em>*</em></span><input name="name" autoComplete="name" placeholder="Your full name" required maxLength={100}/></label>
            <label><span>Phone number <em>*</em></span><input name="phone" type="tel" autoComplete="tel" placeholder="Your phone number" required maxLength={30} onInput={event=>event.currentTarget.setCustomValidity("")}/></label>
            <label><span>Email address</span><input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254}/></label>
            <label>
              <span>Subject <em>*</em></span>
              <select name="subject" defaultValue="" required>
                <option disabled value="">Select a subject</option>
                {topics.map(topic => <option key={topic}>{topic}</option>)}
              </select>
            </label>
            <label className={styles.message}><span>Message <em>*</em></span><textarea name="message" placeholder="How can we help?" rows={4} required maxLength={2500}/></label>
          </div>
          {feedback&&<p role="status">{feedback}</p>}<button disabled={busy} className={styles.submit} type="submit">Send message <ArrowRight size={19} aria-hidden="true"/></button>
        </form>
      </div>
      <ul className={styles.helpTopics} aria-label="What we can help with">
        {helpTopics.map(({ icon: Icon, title, detail }) => <li key={title}>
          <span className={styles.topicIcon}><Icon aria-hidden="true"/></span>
          <span><strong>{title}</strong><small>{detail}</small></span>
        </li>)}
      </ul>
    </div>
  </div>;
}
