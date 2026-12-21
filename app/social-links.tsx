import styles from "./desktop-home.module.css";

const platforms = [
  {
    name: "Facebook", href: "https://www.facebook.com/",
    mark: <path d="M14.3 22v-9h3l.45-3.5H14.3V7.3c0-1 .28-1.7 1.75-1.7h1.85V2.47c-.32-.04-1.42-.14-2.7-.14-2.67 0-4.5 1.63-4.5 4.62V9.5h-3V13h3v9z"/>,
  },
  {
    name: "Instagram", href: "https://www.instagram.com/",
    mark: <><g fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="2.7" y="2.7" width="18.6" height="18.6" rx="5.4"/><circle cx="12" cy="12" r="4.4"/></g><circle cx="17.6" cy="6.5" r="1.2"/></>,
  },
  {
    name: "Twitter", href: "https://twitter.com/",
    mark: <path d="M23.954 4.57a10 10 0 0 1-2.825.775 4.96 4.96 0 0 0 2.163-2.723 9.99 9.99 0 0 1-3.159 1.207 4.92 4.92 0 0 0-8.384 4.482A13.98 13.98 0 0 1 1.64 3.162a4.916 4.916 0 0 0 1.523 6.574 4.9 4.9 0 0 1-2.23-.616v.061a4.92 4.92 0 0 0 3.946 4.827 4.94 4.94 0 0 1-2.224.084 4.93 4.93 0 0 0 4.6 3.419 9.87 9.87 0 0 1-6.102 2.105c-.39 0-.779-.023-1.16-.067a13.93 13.93 0 0 0 7.548 2.212c9.058 0 14.01-7.504 14.01-14.01 0-.213-.005-.425-.014-.636a10.01 10.01 0 0 0 2.46-2.548z"/>,
  },
  {
    name: "LinkedIn", href: "https://www.linkedin.com/",
    mark: <><circle cx="4.1" cy="4.1" r="2.1"/><path d="M2.3 8h3.6v13.8H2.3zM9 8h3.5v1.9c.6-1.1 1.9-2.2 4.2-2.2 4 0 5 2.6 5 6.1v8h-3.8v-7.3c0-2-.4-3.5-2.5-3.5s-2.7 1.6-2.7 3.4v7.4H9z"/></>,
  },
];

export function SocialLinks() {
  return <div id="contact">
    <h3>Follow Us</h3>
    <div className={styles.socialIcons}>
      {platforms.map(({ name, href, mark }) => (
        <a key={name} href={href} aria-label={name} title={name} target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{mark}</svg>
        </a>
      ))}
    </div>
  </div>;
}
