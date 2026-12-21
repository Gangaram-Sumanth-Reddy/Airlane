"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowRight } from "lucide-react";

const introSlides = [
  {
    image: "/images/onboarding-flight-wings.png",
    imageWidth: 941,
    imageHeight: 1672,
    title: ["Airport travel", "made effortless"],
    description: "Reliable rides to and from the airport, right when you need them.",
    action: "Get Started",
  },
  {
    image: "/images/onboarding-terminal-clouds.png",
    imageWidth: 1024,
    imageHeight: 1536,
    title: ["Comfortable", "and on-time"],
    description: "Professional drivers, verified rides and a smooth airport experience.",
    action: "Next",
  },
  {
    image: "/images/onboarding-luggage-clouds.png",
    imageWidth: 1024,
    imageHeight: 1536,
    title: ["From pickup", "to takeoff"],
    description: "A seamless and stress-free airport ride, every time.",
    action: "Next",
  },
];

export function SplashExperience({ onComplete }: { onComplete: () => void }) {
  const [visible, setVisible] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const slide = introSlides[activeSlide];

  function finish() {
    setVisible(false);
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280;
    window.setTimeout(onComplete, delay);
  }

  function continueIntro() {
    if (activeSlide < introSlides.length - 1) {
      setActiveSlide((current) => current + 1);
      return;
    }
    finish();
  }

  function skipCurrentSlide() {
    if (activeSlide < introSlides.length - 1) {
      setActiveSlide((current) => current + 1);
      return;
    }
    finish();
  }

  if (!visible) return <div className="intro-overlay intro-leaving" aria-hidden="true"/>;

  return <div className="intro-overlay">
    <section className="intro-device" aria-label="Airlane introduction">
      <div className={`intro-sky ${activeSlide > 0 ? "intro-sky-next" : ""}`} aria-hidden="true">
        <Image
          key={slide.image}
          className="intro-background"
          src={slide.image}
          alt=""
          width={slide.imageWidth}
          height={slide.imageHeight}
          priority
          sizes="100vw"
        />
      </div>
      <div className={`intro-gradient ${activeSlide > 0 ? "intro-gradient-next" : ""}`} aria-hidden="true"/>
      <button className="intro-skip" onClick={skipCurrentSlide}>Skip</button>
      <div className={`intro-content ${activeSlide > 0 ? "intro-content-next" : ""}`} key={activeSlide} aria-live="polite">
        <div className="intro-copy">
          <h1>{slide.title[0]}<br/>{slide.title[1]}</h1>
          <p>{slide.description}</p>
        </div>
        <div className="intro-footer">
          <div className="intro-dots" role="img" aria-label={`Screen ${activeSlide + 1} of ${introSlides.length}`}>
            {introSlides.map((_, index) => <span className={index === activeSlide ? "active" : ""} key={index}/>)}
          </div>
          <button className="intro-action primary" onClick={continueIntro}>{slide.action} <ArrowRight size={21}/></button>
        </div>
      </div>
    </section>
  </div>;
}
