/* ==========================================================================
   GlassMarket — script.js
   What this file does:
   1. Navbar: "scrolled" shadow, mobile burger menu, active-link highlight
   2. Scroll reveal: sections "open" from a jagged glass edge, cards assemble
   3. Glass-breaking cracks: SVG cracks draw and split while scrolling
   4. Stats: numbers count up
   5. Contact form: simple validation + "Message sent!" alert
   ========================================================================== */

(() => {
  'use strict';

  const $  = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  // Users who ask their system for less motion get a calm, static version.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------
     1. NAVBAR
     ------------------------------------------------------------------ */
  const header   = $('.site-header');
  const burger   = $('#burger');
  const navLinks = $('#nav-links');

  // Add a stronger shadow once the page has been scrolled a little.
  const updateHeader = () => header.classList.toggle('scrolled', window.scrollY > 20);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  // Mobile burger: open / close the dropdown.
  const setMenu = (open) => {
    navLinks.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  burger.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
  // Close the menu after choosing a link, or when pressing Escape.
  navLinks.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  // Highlight the nav link of the section currently in the middle of the screen.
  const sectionLinks = new Map($$('.nav-link').map((a) => [a.getAttribute('href').slice(1), a]));
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      sectionLinks.forEach((link) => link.classList.remove('active'));
      const link = sectionLinks.get(entry.target.id);
      if (link) link.classList.add('active');
    });
  }, { rootMargin: '-45% 0px -50% 0px' }); // a thin band across the middle of the viewport
  sectionLinks.forEach((_, id) => { const el = document.getElementById(id); if (el) spy.observe(el); });

  /* ------------------------------------------------------------------
     2. SCROLL REVEAL (sections + glass cards)
     CSS does the visuals; JS only adds the ".is-in" class at the right time.
     ------------------------------------------------------------------ */

  // Give each card inside a [data-stagger] group an index (--i) so they
  // assemble one after another instead of all at once.
  $$('[data-stagger]').forEach((group) => {
    $$(':scope > .shard', group).forEach((card, i) => card.style.setProperty('--i', i));
  });

  const statsBlock = $('.stats');
  let countersStarted = false;

  const revealTargets = $$('.reveal-section, .shard, .steps');

  if (reduceMotion) {
    // No animation: show everything right away.
    revealTargets.forEach((el) => el.classList.add('is-in'));
    runCounters(true);
  } else {
    const reveal = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);               // animate only once
        if (statsBlock && statsBlock.contains(entry.target)) runCounters(false);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealTargets.forEach((el) => reveal.observe(el));
  }

  /* ------------------------------------------------------------------
     3. GLASS-BREAKING CRACKS
     Each ".crack" divider gets two CSS variables updated on scroll:
       --draw  (0→1)  how much of the crack line is drawn
       --split (0→1)  how far the two glass shards have slid apart
     An IntersectionObserver keeps a list of dividers currently on screen,
     so the scroll handler only touches those (cheap and smooth).
     ------------------------------------------------------------------ */
  const cracks = $$('.crack');
  const visibleCracks = new Set();

  function updateCracks() {
    const vh = window.innerHeight;
    visibleCracks.forEach((crack) => {
      const rect = crack.getBoundingClientRect();
      // progress is 0 when the divider enters at the bottom of the screen
      // and reaches 1 when it is about 30% from the top.
      const progress = clamp((vh - rect.top) / (vh * 0.75), 0, 1);
      crack.style.setProperty('--draw',  clamp(progress * 2, 0, 1).toFixed(3));      // first half: crack draws
      crack.style.setProperty('--split', clamp(progress * 2 - 1, 0, 1).toFixed(3));  // second half: shards split
    });
  }

  if (reduceMotion) {
    // Static, already-cracked look with a small gap — no scroll listener at all.
    cracks.forEach((crack) => {
      crack.style.setProperty('--draw', '1');
      crack.style.setProperty('--split', '0.35');
    });
  } else {
    const crackWatcher = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        entry.isIntersecting ? visibleCracks.add(entry.target) : visibleCracks.delete(entry.target);
      });
      updateCracks();
    }, { rootMargin: '10% 0px 10% 0px' });
    cracks.forEach((crack) => crackWatcher.observe(crack));

    // requestAnimationFrame keeps updates to at most one per screen refresh.
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { updateCracks(); ticking = false; });
    }, { passive: true });
    window.addEventListener('resize', updateCracks);
  }

  /* ------------------------------------------------------------------
     4. COUNT-UP STATS
     ------------------------------------------------------------------ */
  function runCounters(instant) {
    if (countersStarted) return;
    countersStarted = true;

    $$('[data-count]').forEach((el) => {
      const target = Number(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      const format = (n) => Math.round(n).toLocaleString('en-US') + suffix;

      if (instant) { el.textContent = format(target); return; }

      const duration = 1600;
      const start = performance.now();
      const tick = (now) => {
        const t = clamp((now - start) / duration, 0, 1);
        const eased = 1 - Math.pow(1 - t, 3);            // ease-out
        el.textContent = format(target * eased);
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /* ------------------------------------------------------------------
     5. CONTACT FORM (simple validation, no server)
     ------------------------------------------------------------------ */
  const form   = $('#quote-form');
  const status = $('#form-status');

  const rules = {
    name: (v) => (v.trim().length >= 2 ? '' : 'Please enter your name (at least 2 characters).'),
    'contact-info': (v) => {
      const value = v.trim();
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
      const digits = value.replace(/\D/g, '');
      const isPhone = /^[+\d\s()\-.]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
      return isEmail || isPhone ? '' : 'Enter a valid phone number or email address.';
    },
    message: (v) => (v.trim().length >= 10 ? '' : 'Please write at least 10 characters.'),
  };

  function validateField(input) {
    const message = rules[input.id](input.value);
    const field = input.closest('.field');
    field.classList.toggle('invalid', Boolean(message));
    $(`.error[data-for="${input.id}"]`, form).textContent = message;
    return !message;
  }

  const inputs = $$('input, textarea', form);

  // Re-check a field while typing, but only once it has been flagged as wrong.
  inputs.forEach((input) => {
    input.addEventListener('blur', () => validateField(input));
    input.addEventListener('input', () => {
      if (input.closest('.field').classList.contains('invalid')) validateField(input);
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    status.textContent = '';

    // Validate every field (map, not "every", so all errors show at once).
    const allValid = inputs.map(validateField).every(Boolean);
    if (!allValid) {
      const firstBad = inputs.find((i) => i.closest('.field').classList.contains('invalid'));
      if (firstBad) firstBad.focus();
      return;
    }

    status.textContent = 'Message sent! We will get back to you soon.';
    alert('Message sent!');
    form.reset();
    $$('.field', form).forEach((f) => f.classList.remove('invalid'));
  });

  /* ------------------------------------------------------------------
     6. FOOTER YEAR
     ------------------------------------------------------------------ */
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
})();
