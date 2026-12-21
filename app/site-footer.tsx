import { MapPin } from "lucide-react";
import { SocialLinks } from "./social-links";
import { Brand } from "./brand-mark";
import styles from "./desktop-home.module.css";

export function SiteFooter() {
  return <footer className={styles.footer} id="site-footer">
    <div className={styles.footerInner} id="about">
      <div className={styles.footerLinks}>
        <div className={styles.footerBrand}>
          <a href="/" aria-label="Airlane home"><Brand/></a>
          <span><MapPin aria-hidden="true"/>Bengaluru, Karnataka</span>
        </div>
        <div>
          <h3>Explore</h3>
          <a href="/">Home</a><a href="/book-ride">Book a ride</a><a href="/#what-we-offer">What we offer</a><a href="/about-airlane">About Airlane</a><a href="/faqs">FAQs</a>
        </div>
        <div>
          <h3>Our services</h3>
          <a href="/book-ride?trip=pickup">Airport Pickup</a>
          <a href="/book-ride?trip=drop">Airport Drop</a>
          <a href="/#fleet">Our fleet</a>
          <a href="/find-booking">Booking assistance</a>
        </div>
        <SocialLinks/>
      </div>
      <div className={styles.legal}><span>© {new Date().getFullYear()} Airlane. All rights reserved.</span><div><a href="/privacy-policy">Privacy Policy</a><a href="/terms-and-conditions">Terms &amp; Conditions</a></div></div>
    </div>
  </footer>;
}
