/* Dalia Bassel — the behaviour every page of the public site shares: the
   reveal, the bar, the menu, the WhatsApp link and the year. Each page keeps
   only what is its own (the gallery is the front page's, for instance).

   Loaded last, so anything a page builds itself is already in the document
   and the reveal below can see it. */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The bar arrives once the tall header is behind you. Every page has one:
  // the front page's photograph, or the shorter head on the inside pages.
  var nav = $('#nav'), head = document.querySelector('.hero, .phead');
  if (nav && head && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      nav.classList.toggle('show', !es[0].isIntersecting);
    }, { rootMargin: '-72px 0px 0px 0px' }).observe(head);
  }

  // Everything arrives rather than appearing — but nothing may STAY hidden.
  // A reveal that fails leaves the page blank, and a page that is blank to a
  // crawler is a page that does not exist, so there is a net under it.
  var rv = [].slice.call(document.querySelectorAll('.rv'));
  var showAll = function () { rv.forEach(function (e) { e.classList.add('in'); }); };
  if (reduce || !('IntersectionObserver' in window)) {
    showAll();
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var sibs = [].slice.call(en.target.parentNode.children).filter(function (c) { return c.classList.contains('rv'); });
        en.target.style.transitionDelay = (Math.min(sibs.indexOf(en.target), 5) * 90) + 'ms';
        en.target.classList.add('in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '200px 0px 100px 0px', threshold: .02 });
    rv.forEach(function (e) { io.observe(e); });

    // A second guard, because the first one can be outrun. Scroll quickly while
    // the photographs are still loading and the page grows under you: a block
    // can be stepped over before the observer has looked at it, and then it
    // simply never appears. This sweeps up anything already past the fold.
    var ticking = false;
    var sweep = function () {
      var vh = window.innerHeight;
      for (var i = 0; i < rv.length; i++) {
        var e = rv[i];
        if (!e.classList.contains('in') && e.getBoundingClientRect().top < vh) e.classList.add('in');
      }
    };
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; sweep(); });
    }, { passive: true });
    // Scrolling is not the only way the page moves: every photograph that
    // finishes loading changes its height under whatever is below it. Sweep
    // when they land, and a few times early on, because the last scroll of a
    // fast flick can settle without sending one more event.
    window.addEventListener('load', sweep);
    [500, 1200, 2200, 3200].forEach(function (t) { setTimeout(sweep, t); });

    // and the net under both: by now a reader has seen the first screen and
    // reached nothing below it, so showing the rest costs no one the animation
    setTimeout(showAll, 4000);
  }

  // The number is in the link's own href, so the button works with no script.
  // Every button carrying data-ask rewrites the message to name what was
  // clicked, so the studio can tell a dress from a place on the course.
  var wa = $('#wa');
  if (wa) {
    var base = wa.getAttribute('href').split('?')[0];
    var hello = 'Hello Dalia Bassel Couture, I saw your website and I would like to ask about ';
    var say = function (what) { wa.href = base + '?text=' + encodeURIComponent(hello + what); };
    say(document.body.getAttribute('data-ask-default') || 'a dress.');
    document.querySelectorAll('[data-ask]').forEach(function (a) {
      a.addEventListener('click', function () { say(a.getAttribute('data-ask') + '.'); });
    });
  }

  // A link with a fragment on it — /courses#online from the front page — is
  // followed before the real fonts have swapped in. The swap then grows every
  // heading above the target and pushes it down the screen, so you arrive a
  // couple of hundred pixels short of what you clicked. Put it back once the
  // fonts have settled, unless the reader has already taken over: a gesture of
  // their own cancels it, so the page never pulls itself out from under them.
  var target = null;
  try { target = location.hash.length > 1 ? document.querySelector(location.hash) : null; } catch (e) {}
  if (target && document.fonts && document.fonts.ready) {
    var theirs = false;
    var mine = function () { theirs = true; };
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) {
      window.addEventListener(ev, mine, { passive: true, once: true });
    });
    document.fonts.ready.then(function () {
      if (!theirs) target.scrollIntoView();   // honours the scroll-margin in site.css
    }).catch(function () {});
  }

  var burger = $('#burger'), menu = $('#menu');
  if (burger && menu) {
    burger.addEventListener('click', function () {
      burger.setAttribute('aria-expanded', String(menu.classList.toggle('open')));
    });
    menu.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') { menu.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }
    });
  }

  var yr = $('#yr'); if (yr) yr.textContent = new Date().getFullYear();
})();
