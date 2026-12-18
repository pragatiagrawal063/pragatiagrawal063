(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  /* ---------- Preloader ---------- */
  const start = performance.now();
  const finishLoading = () => {
    const wait = Math.max(0, 1100 - (performance.now() - start));
    setTimeout(() => root.classList.add('loaded'), reduceMotion ? 0 : wait);
  };
  if (document.readyState === 'complete') finishLoading();
  else window.addEventListener('load', finishLoading, { once: true });
  setTimeout(() => root.classList.add('loaded'), 3500); // never block on slow assets

  /* ---------- Split hero name into letters ---------- */
  document.querySelectorAll('.hero-name .line').forEach((line, li) => {
    const text = line.textContent;
    line.textContent = '';
    line.setAttribute('aria-hidden', 'true');
    [...text].forEach((ch, i) => {
      const s = document.createElement('span');
      s.className = 'char';
      s.textContent = ch;
      s.style.setProperty('--i', i + li * 6);
      line.appendChild(s);
    });
  });

  /* ---------- Mobile nav ---------- */
  const toggle = document.querySelector('.nav-toggle');
  const links = document.getElementById('nav-links');
  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    links.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }));

  /* ---------- Scroll: header state, progress bar, timeline line ---------- */
  const header = document.querySelector('.site-header');
  const timeline = document.querySelector('.timeline');
  const tItems = [...document.querySelectorAll('.timeline-item')];
  let ticking = false;
  const onScroll = () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    root.style.setProperty('--progress', max > 0 ? (y / max).toFixed(4) : 0);
    header.classList.toggle('scrolled', y > 30);

    if (timeline) {
      const r = timeline.getBoundingClientRect();
      const focus = window.innerHeight * 0.65;
      const p = Math.min(1, Math.max(0, (focus - r.top) / r.height));
      timeline.style.setProperty('--line-p', p.toFixed(4));
      tItems.forEach(item => {
        const node = item.querySelector('.timeline-node').getBoundingClientRect();
        item.classList.toggle('lit', node.top < focus);
      });
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();

  /* ---------- Reveal on scroll ---------- */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('in'));
  }

  /* ---------- Active nav link ---------- */
  const navMap = new Map([...links.querySelectorAll('a')].map(a => [a.getAttribute('href').slice(1), a]));
  const secObs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        navMap.forEach(a => a.classList.remove('active'));
        const a = navMap.get(e.target.id);
        if (a) a.classList.add('active');
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  navMap.forEach((_, id) => { const s = document.getElementById(id); if (s) secObs.observe(s); });

  /* ---------- Rotating words ---------- */
  const words = [...document.querySelectorAll('.rotator > span')];
  if (words.length > 1 && !reduceMotion) {
    let idx = 0;
    setInterval(() => {
      const cur = words[idx];
      idx = (idx + 1) % words.length;
      cur.classList.remove('active');
      cur.classList.add('leaving');
      setTimeout(() => cur.classList.remove('leaving'), 700);
      words[idx].classList.add('active');
    }, 2600);
  }

  /* ---------- 3D tilt ---------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('[data-tilt]').forEach(el => {
      const max = parseFloat(el.dataset.tilt) || 9;
      el.addEventListener('pointerenter', () => el.classList.add('tilting'));
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--rx', ((0.5 - py) * max).toFixed(2) + 'deg');
        el.style.setProperty('--ry', ((px - 0.5) * max).toFixed(2) + 'deg');
        el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', () => {
        el.classList.remove('tilting');
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
      });
    });

    /* Magnetic buttons */
    document.querySelectorAll('.magnetic').forEach(btn => {
      btn.addEventListener('pointermove', e => {
        const r = btn.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        btn.style.translate = `${dx * 0.18}px ${dy * 0.28}px`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.translate = ''; });
    });

    /* Custom cursor */
    const dot = document.querySelector('.cursor-dot');
    const ring = document.querySelector('.cursor-ring');
    let mx = -100, my = -100, rx = -100, ry = -100, shown = false;
    window.addEventListener('pointermove', e => {
      mx = e.clientX; my = e.clientY;
      if (!shown) { root.classList.add('has-cursor'); rx = mx; ry = my; shown = true; }
      dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
    }, { passive: true });
    document.addEventListener('mouseleave', () => { root.classList.remove('has-cursor'); shown = false; });
    const loop = () => {
      rx += (mx - rx) * 0.16;
      ry += (my - ry) * 0.16;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
      requestAnimationFrame(loop);
    };
    loop();
    document.querySelectorAll('a, button, [data-tilt]').forEach(el => {
      el.addEventListener('pointerenter', () => ring.classList.add('hover'));
      el.addEventListener('pointerleave', () => ring.classList.remove('hover'));
    });
  }

  /* ---------- Copy email ---------- */
  const toast = document.querySelector('.toast');
  const showToast = msg => {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => toast.classList.remove('show'), 2200);
  };
  document.querySelectorAll('.copy-email').forEach(btn => btn.addEventListener('click', async () => {
    const email = btn.dataset.email;
    try {
      await navigator.clipboard.writeText(email);
      showToast('Email address copied');
    } catch {
      showToast(email);
    }
  }));

  document.getElementById('year').textContent = new Date().getFullYear();
})();
