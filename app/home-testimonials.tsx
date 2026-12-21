import Image from "next/image";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, ImagePlus, Star, X } from "lucide-react";
import { maxTestimonialPhotoBytes, photoFormatMessage, photoSizeMessage, testimonialPhotoTypes } from "@/lib/testimonial-photo";
import type { PassengerReview } from "@/lib/platform/public-site";
import styles from "./home-testimonials.module.css";

const photoColumns = [
  ["testimonials/terminal-garden", "testimonials/curbside-cab"],
  ["testimonials/leather-bag", "service-airport-pickup", "testimonials/terminal-lights"],
  ["testimonials/tarmac-view"],
  ["testimonials/arrivals-walk"],
  ["testimonials/window-seat"],
  ["testimonials/family-walk"],
  ["contact-flight", "testimonials/packed-bags", "airport-departures-dawn"],
  ["airport-pickup-coordination", "service-airport-drop"],
];

export function HomeTestimonials({reviews=[],compact=false}:{reviews?:PassengerReview[];compact?:boolean}) {
  const heading=useId();
  const visibleReviews = reviews;
  return <section id={compact ? undefined : "testimonials"} className={compact ? styles.compactReviews : styles.section} aria-labelledby={heading}>
    {compact ? <h2 id={heading}>Testimonials</h2> : <div className={styles.gallery}>
      <div className={styles.photos} aria-hidden="true">
        {photoColumns.map(column => <div key={column[0]} className={styles.strip}>
          {column.map(photo => <div className={styles.tile} key={photo}>
            <Image src={`/images/${photo}.webp`} alt="" fill sizes="(max-width: 640px) 50vw, (min-width: 1280px) 320px, 26vw"/>
          </div>)}
        </div>)}
      </div>
      <header className={styles.intro}>
        <span className={styles.label}>Testimonials</span>
        <h2 id={heading}>The airport ride, <span>in their words.</span></h2>
      </header>
    </div>}

    <div className={styles.quotes}>
      {visibleReviews.map(({ id, name, photo, rating, quote, sample }) => <figure key={id}>
        <div className={styles.stars} role="img" aria-label={rating+" out of 5 stars"}>
          {[1, 2, 3, 4, 5].map(star => <Star key={star} size={15} fill={star<=rating?"currentColor":"none"} aria-hidden="true"/>)}
        </div>
        <blockquote>“{quote}”</blockquote>
        <figcaption>
          {photo
            ? <img src={`/api/testimonials/${id}/photo`} alt="" width={42} height={42}/>
            : <span className={styles.avatar} aria-hidden="true">{name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join("") || "A"}</span>}
          <div>
            <strong>{name}</strong>
          <small>{sample ? "Sample passenger" : "Airlane passenger"}</small>
          </div>
        </figcaption>
      </figure>)}
    </div>
    <TestimonialDialog/>
  </section>;
}

function TestimonialDialog() {
  const heading=useId(), publication=useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const confirmation = useRef<HTMLHeadingElement>(null);
  const lastAttempt = useRef<{ payload: string; photo?: File; id: string } | null>(null);
  const [phase, setPhase] = useState<"editing" | "saving" | "saved">("editing");
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [starPress, setStarPress] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (phase === "saved" && dialog.current?.open) confirmation.current?.focus();
  }, [phase]);

  function openForm() {
    if (phase === "saved") {
      setPhase("editing");
      setRating(0);
      setHoverRating(0);
      lastAttempt.current = null;
    }
    dialog.current?.showModal();
  }

  async function sendTestimonial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase !== "editing") return;
    const form = event.currentTarget;
    const name = form.elements.namedItem("firstName") as HTMLInputElement;
    const story = form.elements.namedItem("story") as HTMLTextAreaElement;
    for (const field of [name, story]) {
      if (!field.value.trim()) {
        field.setCustomValidity(field === name ? "Enter your first name." : "Tell us about your ride.");
        field.reportValidity();
        return;
      }
    }
    const data = new FormData(form);
    const photoInput = form.elements.namedItem("photo") as HTMLInputElement;
    const photo = photoInput.files?.[0];
    const testimonial = { firstName: name.value.trim(), rating, story: story.value.trim(), allowPublication: data.has("publish") };
    const payload = JSON.stringify(testimonial);
    setError("");
    setPhase("saving");
    try {
      if (lastAttempt.current?.payload !== payload || lastAttempt.current.photo !== photo) {
        lastAttempt.current = { payload, photo, id: crypto.randomUUID() };
      }
      const json = JSON.stringify({ ...testimonial, id: lastAttempt.current.id });
      let body: string | FormData = json;
      if (photo) {
        body = new FormData();
        body.append("testimonial", json);
        body.append("photo", photo, "testimonial-photo");
      }
      const response = await fetch("/api/testimonials", {
        method: "POST",
        headers: photo ? undefined : { "Content-Type": "application/json" },
        body,
      });
      if (response.status === 413 || response.status === 422) {
        setPhase("editing");
        setError(response.status === 413 ? photoSizeMessage : photoFormatMessage);
        return;
      }
      if (!response.ok) throw new Error("Save failed");
      setPhase("saved");
    } catch {
      setPhase("editing");
      setError("We couldn’t save your testimonial. Please try again.");
    }
  }

  return <>
    <button type="button" className={styles.share} aria-haspopup="dialog" onClick={openForm}>
      Write a review <ArrowUpRight size={17} aria-hidden="true"/>
    </button>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={heading}>
      {phase === "saved" ? <div className={styles.confirmation}>
        <span className={styles.successMark} aria-hidden="true">
          <svg viewBox="0 0 80 80" fill="none" stroke="currentColor" strokeLinecap="round">
            <circle className={styles.checkRing} cx="40" cy="40" r="33" strokeWidth="2" pathLength="1"/>
            <path className={styles.checkStroke} d="M25 40.5 35.5 51 56 29" strokeWidth="5" strokeLinejoin="round" pathLength="1"/>
          </svg>
        </span>
        <h2 ref={confirmation} tabIndex={-1} id={heading}>Thanks for sharing your ride!</h2>
        <p>Your testimonial has been received.</p>
        <button type="button" className={styles.share} onClick={() => dialog.current?.close()}>Done</button>
      </div> : <form onSubmit={sendTestimonial} aria-busy={phase === "saving"}>
        <div className={styles.formHeader}>
          <h2 id={heading}>How was your airport ride?</h2>
          <button type="button" className={styles.close} aria-label="Close testimonial form" onClick={() => dialog.current?.close()}><X size={19}/></button>
        </div>
        <div className={styles.identityRow}>
          <TestimonialPhoto disabled={phase === "saving"}/>
          <label className={styles.firstName}>Your first name
            <input type="text" name="firstName" autoComplete="given-name" maxLength={60} required readOnly={phase === "saving"} onInput={e => e.currentTarget.setCustomValidity("")}/>
          </label>
        </div>
        <fieldset className={styles.rating} disabled={phase === "saving"}>
          <legend>Ride rating</legend>
          <div className={styles.starRow} onPointerLeave={() => setHoverRating(0)}>
            {[1, 2, 3, 4, 5].map(value => <label key={value} className={styles.starChoice}
              data-filled={value <= (hoverRating || rating)}
              onPointerEnter={event => { if (event.pointerType === "mouse") setHoverRating(value); }}>
              <input type="radio" name="rating" value={value} checked={rating === value} required
                aria-label={value === 1 ? "1 star" : value + " stars"}
                onKeyDown={() => setHoverRating(0)}
                onClick={() => setStarPress(press => press + 1)}
                onChange={() => { setHoverRating(0); setRating(value); }}/>
              <span key={rating === value ? starPress : "idle"} className={styles.starGlyph} data-chosen={rating === value} aria-hidden="true">
                <Star size={28} strokeWidth={1.6}/>
              </span>
            </label>)}
          </div>
        </fieldset>
        <label>Your testimonial
          <textarea name="story" placeholder="What stood out about your pickup or drop-off?" rows={4} maxLength={1200} required readOnly={phase === "saving"} onInput={e => e.currentTarget.setCustomValidity("")}/>
        </label>
        <div className={styles.consent}>
          <input id={publication} type="checkbox" name="publish" disabled={phase === "saving"}/>
          <div>
            <label className={styles.permission} htmlFor={publication}>Airlane may publish my review, first name and any photo I&nbsp;attach.</label>
            &nbsp;<a href="/privacy-policy#testimonials" target="_blank" rel="noreferrer" aria-label="Privacy Policy (opens in a new tab)">Privacy Policy</a>
          </div>
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button type="submit" className={styles.share} disabled={phase === "saving"}>
          {phase === "saving" ? "Sending…" : "Send Testimonial"}
        </button>
      </form>}
    </dialog>
  </>;
}

function TestimonialPhoto({ disabled }: { disabled: boolean }) {
  const errorId=useId();
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function selectPhoto(file?: File) {
    let message = "";
    if (file && file.size > maxTestimonialPhotoBytes) message = photoSizeMessage;
    else if (file && (!file.size || !testimonialPhotoTypes.includes(file.type))) message = photoFormatMessage;
    input.current?.setCustomValidity(message);
    setError(message);
    setFileName(file?.name || "");
    setPreview(file && !message ? URL.createObjectURL(file) : "");
  }

  return <>
    <div className={styles.photoField}>
      <div className={styles.avatarWrap}>
        <label className={styles.upload} title="Optional photo · JPG, PNG or WebP · Up to 4 MB">
          <input name="photo" type="file" ref={input} disabled={disabled}
            accept={testimonialPhotoTypes.join(",")} aria-label={fileName ? "Change testimonial photo" : "Choose a testimonial photo (optional)"}
            aria-describedby={error ? errorId : undefined} aria-invalid={Boolean(error)}
            onChange={event => selectPhoto(event.currentTarget.files?.[0])}/>
          {preview && !error
            ? <img src={preview} alt="" width={54} height={54} onError={() => {
              input.current?.setCustomValidity(photoFormatMessage);
              setError(photoFormatMessage);
            }}/>
            : <ImagePlus size={22} aria-hidden="true"/>}
        </label>
        {fileName && <button type="button" className={styles.removePhoto} disabled={disabled} aria-label="Remove photo" onClick={() => {
          if (input.current) input.current.value = "";
          selectPhoto();
          input.current?.focus();
        }}><X size={13} aria-hidden="true"/></button>}
      </div>
      <small className={styles.photoCaption} title={fileName || undefined}>{fileName || "Photo"}</small>
    </div>
    {error && <p id={errorId} className={styles.error} role="alert">{error}</p>}
  </>;
}
