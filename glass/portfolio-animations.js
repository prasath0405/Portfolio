/**
 * Full Stack & MERN Developer Portfolio - Complete Animation Suite
 * Restores 100% of the original GSAP, ScrollTrigger, Lenis, Liquid Glass,
 * 3D Tilt, Stack Cards, Word Scrubbing, and Cursor interactions.
 */

(function () {
  'use strict';

  // Helper selectors
  const $$ = (sel, parent = document) => [...parent.querySelectorAll(sel)];
  const $ = (sel, parent = document) => parent.querySelector(sel);

  // SVG namespace
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Liquid displacement configurations
  const LIQUID_PRESETS = {
    pill: { bezel: 0.9, scale: 38, blur: 3.2, sat: 1.7 },
    chip: { bezel: 0.9, scale: 22, blur: 2.6, sat: 1.6 },
    btn: { bezel: 0.9, scale: 30, blur: 2.4, sat: 1.7 },
    round: { bezel: 1, scale: 26, blur: 1.6, sat: 1.6 },
    dock: { bezel: 0.9, scale: 30, blur: 3, sat: 1.7 },
    lens: { bezel: 1, scale: 120, blur: 0.4, sat: 1.25 },
    cursor: { bezel: 1, scale: 46, blur: 0.3, sat: 1.3 }
  };

  let liquidDefs = null;
  let liquidIdCounter = 0;
  let resizeObserver = null;

  // Generate canvas displacement map for liquid glass optical refraction
  function createDisplacementMapDataUrl(width, height, radius, bezel) {
    const scale = Math.min(1, 128 / width, 48 / height);
    const cw = Math.max(8, Math.round(width * scale));
    const ch = Math.max(8, Math.round(height * scale));
    const cr = radius * scale;
    const cb = Math.max(2, bezel * scale);

    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    const imgData = ctx.createImageData(cw, ch);
    const data = imgData.data;
    const halfW = cw / 2;
    const halfH = ch / 2;

    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const dx = x + 0.5 - halfW;
        const dy = y + 0.5 - halfH;
        const ax = Math.abs(dx) - (halfW - cr);
        const ay = Math.abs(dy) - (halfH - cr);
        let dist, nx, ny;

        if (ax > 0 && ay > 0) {
          const cornerDist = Math.hypot(ax, ay) || 1;
          dist = cr - cornerDist;
          nx = (ax / cornerDist) * Math.sign(dx);
          ny = (ay / cornerDist) * Math.sign(dy);
        } else if (ax > ay) {
          dist = cr - ax;
          nx = Math.sign(dx);
          ny = 0;
        } else {
          dist = cr - ay;
          nx = 0;
          ny = Math.sign(dy);
        }

        let m = 1 - Math.max(0, dist) / cb;
        m = Math.min(1, Math.max(0, m));
        const curve = m * m * (3 - 2 * m);
        const idx = (y * cw + x) * 4;

        data[idx] = 128 - nx * curve * 127;     // R channel: horizontal refraction
        data[idx + 1] = 128 - ny * curve * 127; // G channel: vertical refraction
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL();
  }

  // Apply optical liquid displacement filter to element
  function applyLiquidFilter(el) {
    const presetName = el.dataset.liquid || "";
    const preset = LIQUID_PRESETS[presetName];
    if (!preset || !liquidDefs) return;

    const rect = el.getBoundingClientRect();
    const w = Math.round(el.offsetWidth || rect.width);
    const h = Math.round(el.offsetHeight || rect.height);
    if (w < 4 || h < 4) return;

    if (el._lq && el._lq.w === w && el._lq.h === h && el._lq.node.isConnected) {
      return;
    }

    const borderRadius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    const bezel = Math.max(6, borderRadius * preset.bezel);
    const filterId = el._lq ? el._lq.id : `lq${++liquidIdCounter}`;

    if (el._lq && el._lq.node) el._lq.node.remove();

    const filter = document.createElementNS(SVG_NS, "filter");
    filter.setAttribute("id", filterId);
    filter.setAttribute("x", "0");
    filter.setAttribute("y", "0");
    filter.setAttribute("width", String(w));
    filter.setAttribute("height", String(h));
    filter.setAttribute("filterUnits", "userSpaceOnUse");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    const mapDataUrl = createDisplacementMapDataUrl(w, h, borderRadius, bezel);
    filter.innerHTML = `
      <feImage href="${mapDataUrl}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="${preset.blur}" result="soft"/>
      <feDisplacementMap in="soft" in2="map" scale="${preset.scale}" xChannelSelector="R" yChannelSelector="G" result="bent"/>
      <feColorMatrix in="bent" type="saturate" values="${preset.sat}"/>
    `;

    liquidDefs.appendChild(filter);
    el._lq = { id: filterId, w: w, h: h, node: filter };
    el.style.backdropFilter = `url(#${filterId})`;
    el.classList.add("liquid-on");
  }

  function initLiquidFilters(root = document) {
    if (!liquidDefs || !resizeObserver) return;
    // Limit heavy SVG feDisplacementMap compositors to desktop chrome shells (.nav-pill & .dock)
    $$('[data-liquid="pill"], [data-liquid="dock"]', root).forEach(el => {
      applyLiquidFilter(el);
      resizeObserver.observe(el);
    });
  }

  // Set up SVG container for liquid displacement
  function setupLiquidSystem() {
    const isDesktopFine = matchMedia("(hover: hover) and (pointer: fine)").matches && window.innerWidth > 900;
    const isChromium = (navigator.userAgentData?.brands || []).some(b => /Chromium|Google Chrome|Microsoft Edge|Opera/.test(b.brand)) || /Chrome|Safari/.test(navigator.userAgent);
    if (isDesktopFine && isChromium && !matchMedia("(prefers-reduced-transparency: reduce)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("width", "0");
      svg.setAttribute("height", "0");
      svg.setAttribute("aria-hidden", "true");
      svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;";
      liquidDefs = document.createElementNS(SVG_NS, "defs");
      svg.appendChild(liquidDefs);
      document.body.appendChild(svg);

      resizeObserver = new ResizeObserver(entries => {
        entries.forEach(entry => applyLiquidFilter(entry.target));
      });

      (document.fonts?.ready ?? Promise.resolve()).then(() => initLiquidFilters());
    }
  }

  // Load Vendor Script
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = (err) => reject(err);
      document.head.appendChild(s);
    });
  }

  // Main Initializer
  async function initAnimationSuite() {
    const docEl = document.documentElement;
    docEl.classList.add("js");

    // Load GSAP, ScrollTrigger, Lenis from local glass/vendor
    try {
      if (!window.gsap) await loadScript("./glass/vendor/gsap.min.js");
      if (!window.ScrollTrigger) await loadScript("./glass/vendor/ScrollTrigger.min.js");
      if (!window.Lenis) await loadScript("./glass/vendor/lenis.min.js");
    } catch (e) {
      console.warn("Could not load vendor animations:", e.message);
    }

    setupLiquidSystem();

    // 1. Interactive Cursor & Dynamic Light Sheen
    if (matchMedia("(hover: hover) and (pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      docEl.classList.add("has-pointer");
      const cursorLight = document.querySelector(".cursor-light");
      let cx = innerWidth / 2, cy = innerHeight / 2, targetX = cx, targetY = cy;
      let lightRafId = 0;

      // Ambient cursor light smooth lerp (wakes only while moving)
      const updateCursorLight = () => {
        cx += (targetX - cx) * 0.14;
        cy += (targetY - cy) * 0.14;
        if (cursorLight) {
          cursorLight.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
        }
        if (Math.abs(targetX - cx) > 0.35 || Math.abs(targetY - cy) > 0.35) {
          lightRafId = requestAnimationFrame(updateCursorLight);
        } else {
          cx = targetX;
          cy = targetY;
          lightRafId = 0;
        }
      };

      let lastSheenTime = 0;
      window.addEventListener("pointermove", (e) => {
        targetX = e.clientX;
        targetY = e.clientY;
        if (cursorLight && !lightRafId) {
          lightRafId = requestAnimationFrame(updateCursorLight);
        }

        // Dynamic Glass Specular Highlight throttled to avoid forced layout on every event
        const now = performance.now();
        if (now - lastSheenTime > 32) {
          lastSheenTime = now;
          const targetCard = e.target?.closest?.(".glass, .row, .experience-card, .skill-category-card, .client-card-link, .edu-card");
          if (targetCard) {
            const rect = targetCard.getBoundingClientRect();
            targetCard.style.setProperty("--mx", `${e.clientX - rect.left}px`);
            targetCard.style.setProperty("--my", `${e.clientY - rect.top}px`);
          }
        }
      }, { passive: true });

      // Precision Cursor Ring and Dot
      const cursorEl = document.querySelector(".cursor");
      const cursorRing = document.querySelector(".cursor-ring");
      const cursorDot = document.querySelector(".cursor-dot");

      if (cursorEl && cursorRing && cursorDot) {
        docEl.classList.add("has-cursor");
        let mx = -100, my = -100, rx = -100, ry = -100;
        let scale = 0.46, isDown = false, isInitialized = false;
        let ringRafId = 0, currentScale = 0.46;

        const animateCursorRing = () => {
          rx += (mx - rx) * 0.22;
          ry += (my - ry) * 0.22;
          const targetScale = isDown ? 0.84 * scale : scale;
          currentScale += (targetScale - currentScale) * 0.25;
          cursorRing.style.transform = `translate3d(${rx}px, ${ry}px, 0) scale(${currentScale})`;
          if (Math.abs(mx - rx) > 0.25 || Math.abs(my - ry) > 0.25 || Math.abs(targetScale - currentScale) > 0.005) {
            ringRafId = requestAnimationFrame(animateCursorRing);
          } else {
            rx = mx;
            ry = my;
            currentScale = targetScale;
            cursorRing.style.transform = `translate3d(${rx}px, ${ry}px, 0) scale(${currentScale})`;
            ringRafId = 0;
          }
        };

        const scheduleRing = () => {
          if (!ringRafId) ringRafId = requestAnimationFrame(animateCursorRing);
        };

        window.addEventListener("pointermove", (e) => {
          if (e.pointerType !== "mouse") return;
          mx = e.clientX;
          my = e.clientY;
          if (!isInitialized) {
            rx = mx;
            ry = my;
            isInitialized = true;
          }
          cursorEl.classList.add("on");
          cursorDot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;

          const el = e.target?.closest ? e.target : null;
          const isMedia = !!el?.closest(".stack-card, .rail-card, .device, [data-cursor-media]");
          const isLink = !isMedia && !!el?.closest("a, button, summary, input, select, textarea, label, [data-tilt], .row, .cell, .client-card-link");

          cursorEl.classList.toggle("media", isMedia);
          cursorEl.classList.toggle("link", isLink);
          scale = isMedia ? 1 : isLink ? 0.72 : 0.46;
          scheduleRing();
        }, { passive: true });

        window.addEventListener("pointerdown", () => { isDown = true; scheduleRing(); }, { passive: true });
        window.addEventListener("pointerup", () => { isDown = false; scheduleRing(); }, { passive: true });
        document.addEventListener("pointerleave", () => cursorEl.classList.remove("on"));
        window.addEventListener("blur", () => cursorEl.classList.remove("on"));
      }
    }

    initCoreInteractions();

    if (!window.gsap || !window.ScrollTrigger) {
      $$(".fade-up").forEach((el) => {
        el.style.opacity = "1";
        el.style.transform = "none";
      });
      $$(".reveal-lines .line-in").forEach((el) => {
        el.style.transform = "none";
      });
      return;
    }

    const { gsap, ScrollTrigger, Lenis } = window;
    gsap.registerPlugin(ScrollTrigger);

    // 2. Initialize Lenis Smooth Scrolling
    let lenisInstance = null;
    if (Lenis && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      lenisInstance = new Lenis({
        lerp: 0.09,
        smoothWheel: true,
        wheelMultiplier: 1
      });

      lenisInstance.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => lenisInstance.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
      window.__glass = { lenis: lenisInstance };
    }

    // 3. Smooth Anchor Links Navigation
    document.addEventListener("click", (e) => {
      const link = e.target?.closest?.('a[href^="#"]:not([data-client-target])');
      if (!link) return;
      const href = link.getAttribute("href") || "";
      const target = href === "#top" || href === "#" ? 0 : document.querySelector(href);
      if (target !== null && href !== "#") {
        e.preventDefault();
        if (lenisInstance) {
          lenisInstance.scrollTo(target, { offset: target === 0 ? 0 : -24, duration: 1.4 });
        } else {
          if (target === 0) window.scrollTo({ top: 0, behavior: "smooth" });
          else target.scrollIntoView({ behavior: "smooth" });
        }
      }
    });

    // 4. Auto-Hiding Navigation Bar on Scroll
    let lastScroll = 0;
    const nav = document.getElementById("nav");
    const onScrollNav = (currentScroll) => {
      if (!nav || docEl.classList.contains("menu-open")) return;
      if (currentScroll > 700 && currentScroll > lastScroll + 4) {
        nav.classList.add("hide");
      } else if (currentScroll < lastScroll - 4 || currentScroll < 700) {
        nav.classList.remove("hide");
      }
      lastScroll = currentScroll;
    };

    if (lenisInstance) {
      lenisInstance.on("scroll", (e) => onScrollNav(e.scroll));
    } else {
      window.addEventListener("scroll", () => onScrollNav(window.scrollY), { passive: true });
    }

    // 5. Hero Parallax & Clip-Path Zoom Effect
    const hero = document.querySelector(".hero");
    if (hero) {
      const heroMedia = hero.querySelector("[data-hero-media]");
      const heroInner = hero.querySelector("[data-hero-inner]");
      const scrollCue = hero.querySelector(".scroll-cue");

      const heroTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "bottom top",
          scrub: true
        }
      });

      if (heroMedia) {
        gsap.set(heroMedia, { transformOrigin: "50% 50%" });
        heroTimeline.fromTo(
          heroMedia,
          { clipPath: "inset(0vh 0vw 0vh 0vw round 0px)", scale: 1 },
          { clipPath: "inset(4vh 3.5vw 3vh 3.5vw round 32px)", scale: 0.98, duration: 1, ease: "none" },
          0
        );
      }

      if (heroInner) {
        // Settle gently downward & scale in rather than lifting into the fixed navbar
        gsap.set(heroInner, { transformOrigin: "50% 42%" });
        heroTimeline.fromTo(
          heroInner,
          { y: 0, scale: 1, opacity: 1 },
          { y: 18, scale: 0.96, opacity: 0, duration: 0.34, ease: "power1.in" },
          0
        );
      }

      if (scrollCue) {
        heroTimeline.fromTo(scrollCue, { opacity: 1, y: 0 }, { opacity: 0, y: 10, ease: "none", duration: 0.14 }, 0);
      }
    }

    // 6. 3D Device Showcase Stage ([data-built-stage])
    $$("[data-built-stage]").forEach((stage) => {
      const device = stage.querySelector("[data-built-device]");
      const shot = stage.querySelector("[data-built-shot]");

      if (device) {
        gsap.fromTo(
          device,
          { scale: 0.8, rotateX: 18, y: 60 },
          {
            scale: 1,
            rotateX: 0,
            y: 0,
            ease: "none",
            scrollTrigger: {
              trigger: stage,
              start: "top bottom",
              end: "center 55%",
              scrub: 0.6
            }
          }
        );
      }

      if (shot) {
        gsap.fromTo(
          shot,
          { y: 0 },
          {
            y: () => -(shot.offsetHeight - (shot.parentElement?.offsetHeight || 0)),
            ease: "none",
            scrollTrigger: {
              trigger: stage,
              start: "top 40%",
              end: "bottom top",
              scrub: 0.5,
              invalidateOnRefresh: true
            }
          }
        );
      }
    });

    // 7. Stack Cards Scroll Stacking ([data-stack-card])
    const stackCards = $$("[data-stack-card]");
    stackCards.forEach((card, index) => {
      const inner = card.querySelector(".stack-inner");
      const dim = card.querySelector(".stack-dim");
      const nextCard = stackCards[index + 1];

      if (!nextCard || !inner) return;

      const cardTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: nextCard,
          start: "top bottom",
          end: () => `top ${parseFloat(getComputedStyle(nextCard).top) || 100}px`,
          scrub: true,
          invalidateOnRefresh: true
        }
      });

      cardTimeline.to(inner, { scale: innerWidth <= 760 ? 0.93 : 0.9, ease: "none" }, 0);
      if (dim) cardTimeline.to(dim, { opacity: 0.6, ease: "none" }, 0);
    });

    // 8. Word-by-Word Scrubbing Highlight ([data-scrub-words])
    $$("[data-scrub-words]").forEach((el) => {
      const words = el.querySelectorAll(".w");
      if (words.length) {
        gsap.to(words, {
          color: "#f5f5f7",
          ease: "none",
          stagger: 0.12,
          scrollTrigger: {
            trigger: el,
            start: "top 82%",
            end: "bottom 48%",
            scrub: 0.4
          }
        });
      }
    });

    // 9. Marquee Track Velocity Scroll Acceleration
    const marqueeRows = $$(".marquee-row").map((row) => {
      const item = {
        el: row.querySelector(".marquee-track"),
        dir: Number(row.dataset.dir) || 1,
        x: 0,
        w: 0,
        paused: false
      };
      row.addEventListener("pointerenter", () => { item.paused = true; });
      row.addEventListener("pointerleave", () => { item.paused = false; });
      return item;
    });

    if (marqueeRows.length) {
      const updateDimensions = () => {
        marqueeRows.forEach((item) => {
          if (item.el) {
            item.w = item.el.scrollWidth / 2;
            if (item.dir < 0 && item.x === 0) item.x = -item.w;
          }
        });
      };

      updateDimensions();
      window.addEventListener("resize", updateDimensions, { passive: true });
      document.fonts?.ready.then(updateDimensions);

      let isMarqueeVisible = true;
      const marqueeContainer = document.querySelector("[data-marquee]");
      if (marqueeContainer && "IntersectionObserver" in window) {
        const marqueeObserver = new IntersectionObserver(
          (entries) => { isMarqueeVisible = entries[0].isIntersecting; },
          { rootMargin: "200px 0px" }
        );
        marqueeObserver.observe(marqueeContainer);
      }

      let targetVelocity = 0;
      gsap.ticker.add((time, delta) => {
        if (!isMarqueeVisible || document.hidden) return;
        const scrollVel = lenisInstance ? Math.abs(lenisInstance.velocity || 0) : 0;
        targetVelocity += (Math.min(scrollVel, 60) - targetVelocity) * 0.08;
        const speed = (delta / 1000) * (38 + 9 * targetVelocity);

        marqueeRows.forEach((item) => {
          if (item.w && !item.paused) {
            item.x -= item.dir * speed;
            if (item.dir > 0 && item.x <= -item.w) item.x += item.w;
            if (item.dir < 0 && item.x >= 0) item.x -= item.w;
            item.el.style.transform = `translate3d(${item.x}px, 0, 0)`;
          }
        });
      });
    }

    // 10. Reveal Lines & Fade-Up Stagger
    const animatedSet = new WeakSet();
    const animateIn = (el) => {
      if (animatedSet.has(el)) return;
      animatedSet.add(el);
      el.classList.add("in");

      if (el.matches(".reveal-lines")) {
        gsap.to(el.querySelectorAll(".line-in"), {
          yPercent: 0,
          y: 0,
          duration: 1.05,
          ease: "expo.out",
          stagger: 0.08
        });
      } else {
        gsap.to(el, {
          opacity: 1,
          y: 0,
          duration: 0.9,
          ease: "expo.out",
          delay: 0.06 * (el._order || 0)
        });
      }
    };

    const revealElements = $$(".reveal-lines, .fade-up");
    revealElements.forEach((el) => {
      if (el.matches(".reveal-lines")) {
        el.querySelectorAll(".line-in").forEach((span) => gsap.set(span, { yPercent: 150 }));
      }
      const siblings = [...(el.parentElement?.children || [])].filter((c) => c.classList.contains("fade-up"));
      el._order = Math.min(Math.max(siblings.indexOf(el), 0), 5);

      if (el.getBoundingClientRect().top < innerHeight * 0.92) {
        animateIn(el);
      }
    });

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateIn(entry.target);
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px" }
    );

    revealElements.forEach((el) => {
      if (!animatedSet.has(el)) revealObserver.observe(el);
    });

    // 11. 3D Tilt on Hover ([data-tilt] - lazily initialized per card on first hover)
    if (matchMedia("(hover: hover) and (pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let activeTiltCard = null;

      document.addEventListener("pointermove", (e) => {
        const card = e.target?.closest?.("[data-tilt]");
        if (activeTiltCard && activeTiltCard !== card && activeTiltCard._tilt) {
          activeTiltCard._tilt.x(0);
          activeTiltCard._tilt.y(0);
          activeTiltCard = null;
        }
        if (!card) return;
        activeTiltCard = card;
        if (!card._tilt) {
          gsap.set(card, { transformPerspective: 1000 });
          card._tilt = {
            x: gsap.quickTo(card, "rotationX", { duration: 0.65, ease: "expo.out" }),
            y: gsap.quickTo(card, "rotationY", { duration: 0.65, ease: "expo.out" })
          };
        }
        const rect = card.getBoundingClientRect();
        const normX = (e.clientX - rect.left) / rect.width - 0.5;
        const normY = (e.clientY - rect.top) / rect.height - 0.5;
        card._tilt.x(-9 * normY);
        card._tilt.y(9 * normX);
      }, { passive: true });

      document.addEventListener("pointerleave", () => {
        if (activeTiltCard && activeTiltCard._tilt) {
          activeTiltCard._tilt.x(0);
          activeTiltCard._tilt.y(0);
          activeTiltCard = null;
        }
      });
    }

    // 12. Ghost Parallax Background ([data-ghost])
    $$("[data-ghost]").forEach((ghost) => {
      gsap.fromTo(
        ghost,
        { scale: 1.18, opacity: 0 },
        {
          scale: 0.92,
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: ghost.parentElement,
            start: "top bottom",
            end: "bottom 40%",
            scrub: true
          }
        }
      );
    });

    // 13. Draggable Projects Rail ([data-rail-wrap])
    $$("[data-rail-wrap]").forEach((wrap) => {
      const getActiveTrack = () => wrap.querySelector("[data-rail-track]:not([style*='display: none'])") || wrap.querySelector("[data-rail-track]");

      $$("[data-rail]", wrap).forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          const track = getActiveTrack();
          if (!track) return;
          const step = (track.querySelector(".rail-card, .ab-tl-item, .client-slide-card")?.offsetWidth || 320) + 18;
          track.scrollBy({ left: step * Number(btn.dataset.rail), behavior: "smooth" });
        });
      });

      wrap.querySelectorAll("[data-rail-track]").forEach((track) => {
        let isDown = false, isDragged = false, startX = 0, scrollLeft = 0;
        track.addEventListener("pointerdown", (e) => {
          if (e.pointerType === "mouse" && e.button === 0) {
            isDown = true;
            isDragged = false;
            startX = e.clientX;
            scrollLeft = track.scrollLeft;
          }
        });
        window.addEventListener("pointermove", (e) => {
          if (!isDown) return;
          const diff = e.clientX - startX;
          if (!isDragged && Math.abs(diff) > 6) {
            isDragged = true;
            track.classList.add("dragging");
          }
          if (isDragged) {
            track.scrollLeft = scrollLeft - diff;
          }
        });
        window.addEventListener("pointerup", () => {
          if (!isDown) return;
          isDown = false;
          if (isDragged) {
            setTimeout(() => track.classList.remove("dragging"), 50);
          }
        });
      });
    });

    // 14. Hero Video Autoplay (viewport-gated desktop only; keeps poster instant on mobile/Save-Data)
    const heroVid = document.querySelector(".hero-video");
    const allowHeroVideo = heroVid &&
      window.innerWidth > 760 &&
      !navigator.connection?.saveData &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (allowHeroVideo) {
      const srcWebm = heroVid.getAttribute("data-src-webm");
      const srcMp4 = heroVid.getAttribute("data-src-mp4");
      if (srcWebm) {
        const s = document.createElement("source");
        s.src = srcWebm;
        s.type = "video/webm";
        heroVid.appendChild(s);
      }
      if (srcMp4) {
        const s = document.createElement("source");
        s.src = srcMp4;
        s.type = "video/mp4";
        heroVid.appendChild(s);
      }
      heroVid.load();
      heroVid.play().catch(() => {});

      const heroSectionEl = heroVid.closest(".hero");
      if (heroSectionEl && "IntersectionObserver" in window) {
        const vidObserver = new IntersectionObserver(
          (entries) => {
            if (entries[0].isIntersecting) {
              heroVid.play().catch(() => {});
            } else {
              heroVid.pause();
            }
          },
          { rootMargin: "100px 0px" }
        );
        vidObserver.observe(heroSectionEl);
      }
    }

    // 15. Process Step Counter Animation with Right-Side Scroll & Sticky Support
    const processSection = document.querySelector(".hww-process");
    if (processSection) {
      const stepCounter = document.getElementById("stepCounter");
      const stepBarFill = document.getElementById("stepBarFill");
      const cardsContainer = processSection.querySelector(".process-cards");
      const stepItems = [...processSection.querySelectorAll(".process-step-item, .hww-tier")];

      if (stepItems.length) {
        let activeStepNum = "";

        function activateStep(activeItem, num, pct) {
          stepItems.forEach(i => i.classList.remove("is-active"));
          activeItem.classList.add("is-active");

          if (stepCounter && activeStepNum !== num) {
            activeStepNum = num;
            stepCounter.textContent = num;
            if (window.gsap) {
              gsap.fromTo(stepCounter, 
                { opacity: 0.25, y: -8 }, 
                { opacity: 1, y: 0, duration: 0.22, ease: "power2.out", overwrite: "auto" }
              );
            }
          }
          if (stepBarFill) {
            stepBarFill.style.width = `${pct}%`;
          }
        }

        const onProcessScroll = () => {
          let bestIdx = 0;
          const hasInnerScroll = cardsContainer && (cardsContainer.scrollHeight > cardsContainer.clientHeight + 25);

          if (hasInnerScroll) {
            const maxScroll = cardsContainer.scrollHeight - cardsContainer.clientHeight;
            const curScroll = cardsContainer.scrollTop;

            if (curScroll <= 35) {
              bestIdx = 0;
            } else if (curScroll >= maxScroll - 35) {
              bestIdx = stepItems.length - 1;
            } else {
              const cRect = cardsContainer.getBoundingClientRect();
              const focal = cRect.top + cRect.height * 0.42;
              let minDistance = Infinity;

              stepItems.forEach((item, index) => {
                const rect = item.getBoundingClientRect();
                const center = rect.top + rect.height * 0.4;
                const dist = Math.abs(center - focal);
                if (dist < minDistance) {
                  minDistance = dist;
                  bestIdx = index;
                }
              });
            }
          } else {
            const vhCenter = window.innerHeight * 0.46;
            let minDistance = Infinity;

            stepItems.forEach((item, index) => {
              const rect = item.getBoundingClientRect();
              const center = rect.top + rect.height * 0.35;
              const dist = Math.abs(center - vhCenter);
              if (dist < minDistance) {
                minDistance = dist;
                bestIdx = index;
              }
            });
          }

          const activeItem = stepItems[bestIdx];
          if (activeItem) {
            const stepNum = activeItem.getAttribute("data-step") || `0${bestIdx + 1}`;
            const pct = ((bestIdx + 1) / stepItems.length) * 100;
            activateStep(activeItem, stepNum, pct);
          }
        };

        window.addEventListener("scroll", onProcessScroll, { passive: true });
        window.addEventListener("resize", onProcessScroll, { passive: true });

        // Initial activation
        const firstNum = stepItems[0].getAttribute("data-step") || "01";
        activateStep(stepItems[0], firstNum, (1 / stepItems.length) * 100);
      }
    }

    // 16-18 are initialized in initCoreInteractions() so they always work even if GSAP fails.
    // Refresh ScrollTrigger after fonts and layout settle
    window.addEventListener("load", () => ScrollTrigger.refresh());
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  }

  function initCoreInteractions() {
    // 15b. Universal Mobile Navigation Drawer (.nav-burger + #sheet)
    const burger = document.querySelector(".nav-burger");
    const sheet = document.getElementById("sheet");
    if (burger && sheet && !burger.dataset.sheetBound) {
      burger.dataset.sheetBound = "1";
      const docEl = document.documentElement;
      const setMenuOpen = (open) => {
        docEl.classList.toggle("menu-open", open);
        burger.setAttribute("aria-expanded", open ? "true" : "false");
        sheet.setAttribute("aria-hidden", open ? "false" : "true");
        document.body.style.overflow = open ? "hidden" : "";
      };

      burger.addEventListener("click", () => {
        setMenuOpen(!docEl.classList.contains("menu-open"));
      });

      sheet.addEventListener("click", (e) => {
        if (e.target === sheet || e.target.closest("a")) {
          setMenuOpen(false);
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && docEl.classList.contains("menu-open")) {
          setMenuOpen(false);
        }
      });
    }

    // 16. Live Chat & WhatsApp Floating Dock
    const docks = document.querySelectorAll(".dock");
    docks.forEach(dock => {
      const toggleBtns = dock.querySelectorAll("#dockChatToggle, #dockChatIcon");
      const popup = dock.querySelector("#dockPopup");
      toggleBtns.forEach(btn => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!popup) return;
          const isHidden = popup.hasAttribute("hidden");
          if (isHidden) {
            popup.removeAttribute("hidden");
            btn.setAttribute("aria-expanded", "true");
          } else {
            popup.setAttribute("hidden", "");
            btn.setAttribute("aria-expanded", "false");
          }
        });
      });
      document.addEventListener("click", (e) => {
        if (popup && !dock.contains(e.target)) {
          popup.setAttribute("hidden", "");
          toggleBtns.forEach(b => b.setAttribute("aria-expanded", "false"));
        }
      });
    });

    // 17. Contact Form AJAX Submission with Live Feedback
    const contactForms = document.querySelectorAll("#portfolioContactForm, .contact-ajax-form");
    contactForms.forEach(form => {
      const submitBtn = form.querySelector('button[type="submit"]');
      const submitBtnText = submitBtn ? (submitBtn.querySelector("span") || submitBtn) : null;
      const statusBox = form.querySelector(".contact-form-status") || form.parentElement?.querySelector(".contact-form-status");

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nameInput = form.querySelector('[name="name"]');
        const emailInput = form.querySelector('[name="email"]');
        const phoneInput = form.querySelector('[name="phone"]');
        const subjectInput = form.querySelector('[name="subject"]');
        const messageInput = form.querySelector('[name="message"]');

        const name = nameInput?.value?.trim() || "";
        const email = emailInput?.value?.trim() || "";
        const phone = phoneInput?.value?.trim() || "";
        const subject = subjectInput?.value?.trim() || "Portfolio Inquiry";
        const message = messageInput?.value?.trim() || "";

        if (!name || !email || !message) {
          if (statusBox) {
            statusBox.style.display = "block";
            statusBox.style.background = "rgba(239, 68, 68, 0.15)";
            statusBox.style.border = "1px solid rgba(239, 68, 68, 0.35)";
            statusBox.style.color = "#fca5a5";
            statusBox.textContent = "Please fill in your name, email, and message.";
          }
          return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          if (statusBox) {
            statusBox.style.display = "block";
            statusBox.style.background = "rgba(239, 68, 68, 0.15)";
            statusBox.style.border = "1px solid rgba(239, 68, 68, 0.35)";
            statusBox.style.color = "#fca5a5";
            statusBox.textContent = "Please enter a valid email address.";
          }
          return;
        }

        if (submitBtn) submitBtn.disabled = true;
        const originalText = submitBtnText ? submitBtnText.textContent : "Send Message";
        if (submitBtnText) submitBtnText.textContent = "Sending message...";

        const isPureStaticHost = location.hostname.endsWith("github.io") || location.protocol === "file:";
        const openMailtoFallback = () => {
          const mailSubject = encodeURIComponent(`[Portfolio Inquiry] ${subject} - ${name}`);
          const mailBody = encodeURIComponent(`Name: ${name}\nEmail: ${email}\nPhone / WhatsApp: ${phone || "N/A"}\nSubject: ${subject}\n\nMessage:\n${message}`);
          const mailtoUrl = `mailto:hariprasathkandhasamy99@gmail.com?subject=${mailSubject}&body=${mailBody}`;
          if (statusBox) {
            statusBox.style.display = "block";
            statusBox.style.background = "rgba(99, 102, 241, 0.16)";
            statusBox.style.border = "1px solid rgba(99, 102, 241, 0.35)";
            statusBox.style.color = "#c7d2fe";
            statusBox.innerHTML = `Opening your email app to send to <strong>hariprasathkandhasamy99@gmail.com</strong>. <a href="${mailtoUrl}" style="color:#fff;text-decoration:underline;">Click here if it didn't open</a> or chat on <a href="https://wa.me/918056564031" target="_blank" rel="noreferrer" style="color:#86efac;text-decoration:underline;">WhatsApp</a>.`;
          }
          window.location.href = mailtoUrl;
        };

        if (isPureStaticHost) {
          openMailtoFallback();
          if (submitBtn) submitBtn.disabled = false;
          if (submitBtnText) submitBtnText.textContent = originalText;
          return;
        }

        if (statusBox) {
          statusBox.style.display = "block";
          statusBox.style.background = "rgba(255, 255, 255, 0.08)";
          statusBox.style.border = "1px solid rgba(255, 255, 255, 0.15)";
          statusBox.style.color = "#d4d4d8";
          statusBox.textContent = "Sending your message to Hariprasath...";
        }

        try {
          const res = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, phone, subject, message })
          });
          if (!res.ok && (res.status === 404 || res.status === 405)) {
            openMailtoFallback();
            return;
          }
          const result = await res.json();

          if (result.success) {
            if (statusBox) {
              statusBox.style.display = "block";
              statusBox.style.background = "rgba(34, 197, 94, 0.16)";
              statusBox.style.border = "1px solid rgba(34, 197, 94, 0.35)";
              statusBox.style.color = "#86efac";
              statusBox.innerHTML = `✓ <strong>Thank you, ${name}!</strong> Your message has been sent successfully. Hariprasath will reply to <em>${email}</em> shortly.`;
            }
            form.reset();
          } else {
            throw new Error(result.message || "Failed to deliver message.");
          }
        } catch (err) {
          openMailtoFallback();
        } finally {
          if (submitBtn) submitBtn.disabled = false;
          if (submitBtnText) submitBtnText.textContent = originalText;
        }
      });
    });

    // 18. Live Dynamic IST Timezone Clock in Executive Studio Footer
    function updateStudioFooterClock() {
      const clockEl = document.getElementById("footerLiveTime");
      if (!clockEl) return;
      try {
        const now = new Date();
        const options = { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true };
        clockEl.textContent = now.toLocaleTimeString("en-US", options) + " IST";
      } catch (e) {
        const now = new Date();
        clockEl.textContent = now.toLocaleTimeString() + " IST";
      }
    }
    updateStudioFooterClock();
    setInterval(updateStudioFooterClock, 1000);
  }

  // Initialize on DOM ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAnimationSuite);
  } else {
    initAnimationSuite();
  }
})();
