import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { heroMedia } from "../utils/heroMedia.js";

function HeroMedia({ slide, active = false, visible = false, muted = true, activeVideoRef }) {
  const localVideoRef = useRef(null);
  const videoRef = activeVideoRef || localVideoRef;
  const media = heroMedia(slide);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePlayback = () => {
      if (active && visible && !motion.matches && !document.hidden) video.play().catch(() => {});
      else video.pause();
    };
    updatePlayback();
    motion.addEventListener("change", updatePlayback);
    document.addEventListener("visibilitychange", updatePlayback);
    return () => {
      video.pause();
      motion.removeEventListener("change", updatePlayback);
      document.removeEventListener("visibilitychange", updatePlayback);
    };
  }, [active, visible, media.type, media.url, videoRef]);
  return media.type === "video"
    ? <video ref={videoRef} src={media.url} muted={muted} loop playsInline preload="metadata" aria-label={slide.title || "Featured collection"} />
    : <img src={media.url} alt={active && slide.hideText ? slide.title || "Featured collection" : ""} loading={active ? "eager" : "lazy"} fetchPriority={active ? "high" : "auto"} />;
}

export default function HomeHeroCarousel({ slides = [] }) {
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const activeVideoRef = useRef(null);
  const stageRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [transition, setTransition] = useState(null);
  const transitioning = useRef(false);
  const pointerStart = useRef(null);
  const suppressClick = useRef(false);
  const count = slides.length;
  const current = count ? active % count : 0;
  const goTo = useCallback((index, direction = 1) => {
    if (count < 2 || transitioning.current) return;
    const next = (index + count) % count;
    if (next === current) return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      transitioning.current = true;
      setTransition({ from: current, direction });
    }
    activeVideoRef.current?.pause();
    setMuted(true);
    setActive(next);
  }, [count, current]);
  const move = (delta) => goTo(current + delta, delta);
  const hasSlides = count > 0;
  useEffect(() => {
    if (!hasSlides) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting && entry.intersectionRatio >= 0.5);
    }, { threshold: 0.5 });
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, [hasSlides]);
  useEffect(() => {
    if (!transition) return undefined;
    const timer = window.setTimeout(() => {
      setTransition(null);
      transitioning.current = false;
    }, 550);
    return () => window.clearTimeout(timer);
  }, [transition]);
  useEffect(() => {
    setActive(0);
    setTransition(null);
    transitioning.current = false;
  }, [count]);
  useEffect(() => {
    if (count < 2 || paused || !muted || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => {
      if (!pointerStart.current) goTo(current + 1, 1);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [count, paused, muted, current, goTo]);
  if (!count) return null;
  return <section className={`homeHeroCarousel${count === 1 ? " singleSlide" : ""}`} aria-label="Featured collections" aria-roledescription="carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }} onKeyDown={(event) => { if (count < 2) return; if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1); } }}>
    <div
      ref={stageRef}
      className={`homeHeroStage${transition ? " isSliding" : ""}`}
      style={{ "--slide-direction": transition?.direction || 1 }}
      onPointerDown={(event) => {
        if (count < 2 || !event.isPrimary || event.button !== 0) return;
        suppressClick.current = false;
        pointerStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onPointerUp={(event) => {
        const start = pointerStart.current;
        if (start?.id !== event.pointerId) return;
        pointerStart.current = null;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy)) return;
        suppressClick.current = true;
        move(dx < 0 ? 1 : -1);
      }}
      onPointerCancel={(event) => {
        if (pointerStart.current?.id === event.pointerId) pointerStart.current = null;
      }}
      onPointerLeave={(event) => {
        if (pointerStart.current?.id === event.pointerId) pointerStart.current = null;
      }}
      onDragStart={(event) => { if (count > 1) event.preventDefault(); }}
      onClickCapture={(event) => {
        if (!suppressClick.current || event.detail === 0) return;
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {transition && slides[transition.from] && <article className="homeHeroSlide outgoing" aria-hidden="true" inert>
        <div className="homeHeroSlideLink">
          <HeroMedia slide={slides[transition.from]} />
          {!slides[transition.from].hideText && <div className="homeHeroCopy"><span className="eyebrow">Modern collection</span><h1>{slides[transition.from].title || "Fresh arrivals for everyday living"}</h1><p>{slides[transition.from].subtitle || "Shop thoughtfully selected products with trusted checkout."}</p><span className="heroPrimary">Shop Now</span></div>}
        </div>
      </article>}
      {(count > 1 ? [-1, 0, 1] : [0]).map((offset) => {
        const index = (current + offset + count) % count;
        const slide = slides[index];
        const link = /^(?:https?:\/\/|\/(?!\/)|#)/i.test(slide.linkUrl || "") ? slide.linkUrl : "#/products";
        return offset ? <button key={offset} className={`homeHeroSlide ${offset < 0 ? "previous" : "next"}`} type="button" tabIndex={-1} onClick={() => move(offset)} aria-label={offset < 0 ? "Previous banner" : "Next banner"}><HeroMedia slide={slide} /></button> : <article key="current" className="homeHeroSlide current" aria-label={`${index + 1} of ${count}`} aria-roledescription="slide">
          <a key={index} className={`homeHeroSlideLink${slide.hideText ? " imageOnly" : ""}`} href={link} aria-label={slide.title || "Shop featured collection"}>
            <HeroMedia slide={slide} active visible={visible} muted={muted} activeVideoRef={activeVideoRef} />
            {!slide.hideText && <div className="homeHeroCopy"><span className="eyebrow">Modern collection</span><h1>{slide.title || "Fresh arrivals for everyday living"}</h1><p>{slide.subtitle || "Shop thoughtfully selected products with trusted checkout."}</p><span className="heroPrimary">Shop Now</span></div>}
          </a>
          {heroMedia(slide).type === "video" && <button className="homeHeroSound" type="button" aria-label={muted ? "Unmute hero video" : "Mute hero video"} aria-pressed={!muted} onClick={() => {
            const nextMuted = !muted;
            const video = activeVideoRef.current;
            if (video) {
              video.muted = nextMuted;
              if (visible && !document.hidden && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                video.play().catch(() => {});
              }
            }
            setMuted(nextMuted);
          }}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>}
        </article>;
      })}
    </div>
    {count > 1 && <div className="homeHeroDots" aria-label="Choose banner">{slides.map((slide, index) => <button key={slide._id || index} type="button" className={current === index ? "active" : ""} aria-label={`Show banner ${index + 1}`} aria-pressed={current === index} onClick={() => goTo(index, index > current ? 1 : -1)} />)}</div>}
  </section>;
}
